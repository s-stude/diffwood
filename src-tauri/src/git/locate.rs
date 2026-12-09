use std::ffi::OsString;
use std::os::unix::fs::PermissionsExt;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::time::Duration;

use super::process::run_with_deadline;
use super::runner::{Git, Version, isolated_env, spawn_error};
use crate::error::{AppError, AppResult, ErrorCode};

pub const OVERRIDE_VAR: &str = "GITVIEW_GIT";
const APPLE_SHIM: &str = "/usr/bin/git";
const VERSION_TIMEOUT: Duration = Duration::from_secs(5);
const SHELL_TIMEOUT: Duration = Duration::from_secs(3);
const OUTPUT_CAP: usize = 64 * 1024;
const PATH_START: &str = "__GITVIEW_PATH_START__";
const PATH_END: &str = "__GITVIEW_PATH_END__";

pub struct LocateEnv {
    // `GITVIEW_GIT`: when set, the only candidate, with no fallback (tests and users with a custom Git).
    pub override_path: Option<PathBuf>,
    pub search_path: Vec<PathBuf>,
    pub extra_candidates: Vec<PathBuf>,
    pub timeout: Duration,
    pub command_line_tools_installed: fn() -> bool,
}

impl LocateEnv {
    pub fn from_system() -> Self {
        let override_path = std::env::var_os(OVERRIDE_VAR)
            .filter(|v| !v.is_empty())
            .map(PathBuf::from);
        let mut dirs: Vec<PathBuf> = Vec::new();
        if override_path.is_none() {
            if let Some(p) = login_shell_path() {
                dirs.extend(std::env::split_paths(&p));
            }
            if let Some(p) = std::env::var_os("PATH") {
                dirs.extend(std::env::split_paths(&p));
            }
        }
        Self {
            override_path,
            search_path: dirs,
            extra_candidates: ["/opt/homebrew/bin/git", "/usr/local/bin/git", APPLE_SHIM]
                .into_iter()
                .map(PathBuf::from)
                .collect(),
            timeout: VERSION_TIMEOUT,
            command_line_tools_installed,
        }
    }

    fn candidates(&self) -> Vec<PathBuf> {
        let mut out: Vec<PathBuf> = Vec::new();
        for c in self
            .search_path
            .iter()
            .map(|d| d.join("git"))
            .chain(self.extra_candidates.iter().cloned())
        {
            if !out.contains(&c) {
                out.push(c);
            }
        }
        out
    }
}

fn not_installed() -> AppError {
    AppError::new(
        ErrorCode::GitNotFound,
        "Git is not installed. Install the Xcode Command Line Tools (xcode-select --install) or Homebrew Git.",
    )
}

fn is_executable_file(p: &Path) -> bool {
    std::fs::metadata(p)
        .map(|m| m.is_file() && m.permissions().mode() & 0o111 != 0)
        .unwrap_or(false)
}

// Tries the candidates in order and returns the first usable Git. When none is usable,
// returns the error of the first candidate that exists, or `git_not_found`.
pub fn locate(env: &LocateEnv) -> AppResult<Git> {
    if let Some(p) = &env.override_path {
        if !is_executable_file(p) {
            return Err(not_installed().with_detail(format!("{OVERRIDE_VAR}={}", p.display())));
        }
        return check_candidate(p, env);
    }
    let mut first_error: Option<AppError> = None;
    for exe in env.candidates().into_iter().filter(|p| is_executable_file(p)) {
        match check_candidate(&exe, env) {
            Ok(git) => return Ok(git),
            Err(e) => {
                first_error.get_or_insert(e);
            }
        }
    }
    Err(first_error.unwrap_or_else(not_installed))
}

fn check_candidate(exe: &Path, env: &LocateEnv) -> AppResult<Git> {
    if exe == Path::new(APPLE_SHIM) && !(env.command_line_tools_installed)() {
        return Err(AppError::new(
            ErrorCode::GitUnusable,
            "Git needs the Xcode Command Line Tools. Run xcode-select --install in Terminal, then open the repository again.",
        ));
    }
    let text = version_text(exe, env.timeout)?;
    let version = parse_version(&text).ok_or_else(|| {
        AppError::new(ErrorCode::GitUnusable, "Git returned an unknown version.")
            .with_detail(format!("{}: {text}", exe.display()))
    })?;
    if version < Version::MIN_SUPPORTED {
        return Err(AppError::new(
            ErrorCode::GitUnusable,
            format!(
                "Git {}.{}.{} is too old. {} needs Git 2.39 or newer.",
                version.0,
                version.1,
                version.2,
                crate::PRODUCT_NAME
            ),
        )
        .with_detail(exe.display().to_string()));
    }
    Ok(Git::new(exe.to_path_buf(), version))
}

fn version_text(exe: &Path, timeout: Duration) -> AppResult<String> {
    let mut cmd = Command::new(exe);
    cmd.env_clear()
        .envs(isolated_env(std::env::vars_os().collect()))
        .arg("--version");
    let out = run_with_deadline(cmd, timeout, OUTPUT_CAP)
        .map_err(|e| spawn_error(&e, exe))?
        .ok_or_else(|| {
            AppError::new(ErrorCode::GitUnusable, "Git did not answer in time.").with_detail(format!(
                "{} --version took more than {:?}",
                exe.display(),
                timeout
            ))
        })?;
    if !out.status.success() {
        return Err(
            AppError::new(ErrorCode::GitUnusable, "Git cannot be started.").with_detail(format!(
                "{}: {}",
                exe.display(),
                String::from_utf8_lossy(&out.stderr).trim()
            )),
        );
    }
    Ok(String::from_utf8_lossy(&out.stdout).trim().to_string())
}

// "git version 2.50.1 (Apple Git-155)" -> 2.50.1
pub fn parse_version(text: &str) -> Option<Version> {
    let rest = text.trim().strip_prefix("git version ")?;
    let mut nums = rest
        .split(|c: char| !c.is_ascii_digit())
        .take_while(|s| !s.is_empty())
        .map(|s| s.parse::<u32>().ok());
    let major = nums.next()??;
    let minor = nums.next()??;
    let patch = nums.next().flatten().unwrap_or(0);
    Some(Version(major, minor, patch))
}

fn command_line_tools_installed() -> bool {
    let mut cmd = Command::new("/usr/bin/xcode-select");
    cmd.arg("-p");
    matches!(run_with_deadline(cmd, VERSION_TIMEOUT, 4096), Ok(Some(c)) if c.status.success())
}

// A Finder launch gets a short PATH. Read the PATH of the user's login shell instead.
// `-l` (not `-i`): interactive startup files can start terminal programs.
fn login_shell_path() -> Option<OsString> {
    let shell = std::env::var_os("SHELL").unwrap_or_else(|| "/bin/zsh".into());
    let script = format!("printf '%s%s%s' '{PATH_START}' \"$PATH\" '{PATH_END}'");
    let mut cmd = Command::new(shell);
    cmd.args(["-lc", &script]);
    let out = run_with_deadline(cmd, SHELL_TIMEOUT, OUTPUT_CAP).ok()??;
    extract_marked_path(&String::from_utf8_lossy(&out.stdout)).map(OsString::from)
}

pub fn extract_marked_path(out: &str) -> Option<String> {
    let start = out.rfind(PATH_START)? + PATH_START.len();
    let end = start + out[start..].find(PATH_END)?;
    let path = &out[start..end];
    (!path.is_empty()).then(|| path.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::Instant;

    fn fake_git(dir: &Path, body: &str) -> PathBuf {
        let p = dir.join("git");
        std::fs::write(&p, format!("#!/bin/sh\n{body}\n")).unwrap();
        std::fs::set_permissions(&p, std::fs::Permissions::from_mode(0o755)).unwrap();
        p
    }

    fn env_with(search: Vec<PathBuf>, timeout: Duration) -> LocateEnv {
        LocateEnv {
            override_path: None,
            search_path: search,
            extra_candidates: vec![],
            timeout,
            command_line_tools_installed: || true,
        }
    }

    #[test]
    fn parses_versions() {
        assert_eq!(
            parse_version("git version 2.50.1 (Apple Git-155)"),
            Some(Version(2, 50, 1))
        );
        assert_eq!(parse_version("git version 2.39.0\n"), Some(Version(2, 39, 0)));
        assert_eq!(parse_version("git version 2.45.windows.1"), Some(Version(2, 45, 0)));
        assert_eq!(parse_version("hello"), None);
    }

    #[test]
    fn no_git_on_path_is_git_not_found() {
        let dir = crate::test_support::tempdir();
        let err = locate(&env_with(vec![dir.path().into()], VERSION_TIMEOUT)).unwrap_err();
        assert_eq!(err.code, ErrorCode::GitNotFound);
    }

    #[test]
    fn git_that_hangs_is_git_unusable() {
        let dir = crate::test_support::tempdir();
        fake_git(dir.path(), "sleep 5");
        let start = Instant::now();
        let err = locate(&env_with(vec![dir.path().into()], Duration::from_millis(300))).unwrap_err();
        assert_eq!(err.code, ErrorCode::GitUnusable);
        assert!(start.elapsed() < Duration::from_secs(3));
    }

    #[test]
    fn old_git_is_git_unusable() {
        let dir = crate::test_support::tempdir();
        fake_git(dir.path(), "echo 'git version 2.30.1'");
        let err = locate(&env_with(vec![dir.path().into()], VERSION_TIMEOUT)).unwrap_err();
        assert_eq!(err.code, ErrorCode::GitUnusable);
        assert!(err.message.contains("2.30.1"));
    }

    #[test]
    fn first_candidate_on_path_wins() {
        let a = crate::test_support::tempdir();
        let b = crate::test_support::tempdir();
        fake_git(a.path(), "echo 'git version 2.44.0'");
        fake_git(b.path(), "echo 'git version 2.50.0'");
        let git = locate(&env_with(vec![a.path().into(), b.path().into()], VERSION_TIMEOUT)).unwrap();
        assert_eq!(git.version, Version(2, 44, 0));
        assert_eq!(git.exe, a.path().join("git"));
    }

    #[test]
    fn override_is_the_only_candidate() {
        let a = crate::test_support::tempdir();
        fake_git(a.path(), "echo 'git version 2.50.0'");
        let mut env = env_with(vec![a.path().into()], VERSION_TIMEOUT);
        env.override_path = Some("/nonexistent/git".into());
        assert_eq!(locate(&env).unwrap_err().code, ErrorCode::GitNotFound);
    }

    #[test]
    fn a_failing_candidate_falls_back_to_the_next() {
        let bad = crate::test_support::tempdir();
        let good = crate::test_support::tempdir();
        fake_git(bad.path(), "echo 'git version 2.30.0'");
        fake_git(good.path(), "echo 'git version 2.50.0'");
        let git = locate(&env_with(vec![bad.path().into(), good.path().into()], VERSION_TIMEOUT)).unwrap();
        assert_eq!(git.exe, good.path().join("git"));
    }

    #[test]
    fn non_executable_file_is_skipped() {
        let a = crate::test_support::tempdir();
        let b = crate::test_support::tempdir();
        std::fs::write(a.path().join("git"), "not a program").unwrap();
        fake_git(b.path(), "echo 'git version 2.50.0'");
        let git = locate(&env_with(vec![a.path().into(), b.path().into()], VERSION_TIMEOUT)).unwrap();
        assert_eq!(git.exe, b.path().join("git"));
    }

    #[test]
    fn override_does_not_fall_back() {
        let a = crate::test_support::tempdir();
        let good = crate::test_support::tempdir();
        let old = fake_git(a.path(), "echo 'git version 2.30.0'");
        fake_git(good.path(), "echo 'git version 2.50.0'");
        let mut env = env_with(vec![good.path().into()], VERSION_TIMEOUT);
        env.override_path = Some(old);
        assert_eq!(locate(&env).unwrap_err().code, ErrorCode::GitUnusable);
    }

    #[test]
    fn git_with_a_background_child_holding_stdout_is_found_in_time() {
        let a = crate::test_support::tempdir();
        // The background child holds stdout for 30 s and the timeout is 20 s: a locator that waits
        // for the pipe's end fails at the timeout. One that kills the process group when Git exits
        // is far under the 10 s limit, which leaves room for a loaded machine.
        fake_git(a.path(), "sleep 30 & echo 'git version 2.50.0'");
        let start = Instant::now();
        let git = locate(&env_with(vec![a.path().into()], Duration::from_secs(20))).unwrap();
        assert_eq!(git.version, Version(2, 50, 0));
        assert!(start.elapsed() < Duration::from_secs(10), "took {:?}", start.elapsed());
    }

    #[test]
    fn apple_shim_without_command_line_tools_is_git_unusable() {
        if !Path::new(APPLE_SHIM).is_file() {
            return;
        }
        let env = LocateEnv {
            override_path: None,
            search_path: vec![],
            extra_candidates: vec![APPLE_SHIM.into()],
            timeout: VERSION_TIMEOUT,
            command_line_tools_installed: || false,
        };
        let err = locate(&env).unwrap_err();
        assert_eq!(err.code, ErrorCode::GitUnusable);
        assert!(err.message.contains("xcode-select --install"));
    }

    #[test]
    fn extracts_path_between_markers_and_ignores_shell_noise() {
        let out = format!("Welcome!\n{PATH_START}/opt/homebrew/bin:/usr/bin{PATH_END}");
        assert_eq!(extract_marked_path(&out).as_deref(), Some("/opt/homebrew/bin:/usr/bin"));
        assert_eq!(extract_marked_path("nothing"), None);
    }
}
