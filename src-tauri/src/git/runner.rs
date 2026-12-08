use std::ffi::{OsStr, OsString};
use std::io;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::time::Duration;

use super::process::{Captured, Limited, run_limited, spawn};
use crate::error::{AppError, AppResult, ErrorCode};

#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord)]
pub struct Version(pub u32, pub u32, pub u32);

impl Version {
    pub const MIN_SUPPORTED: Version = Version(2, 39, 0);
    pub const NO_LAZY_FETCH: Version = Version(2, 45, 0);
}

#[derive(Debug, Clone)]
pub enum EnvSource {
    Process,
    #[cfg(test)]
    Fixed(Vec<(OsString, OsString)>),
}

impl EnvSource {
    fn vars(&self) -> Vec<(OsString, OsString)> {
        match self {
            EnvSource::Process => std::env::vars_os().collect(),
            #[cfg(test)]
            EnvSource::Fixed(vars) => vars.clone(),
        }
    }
}

#[derive(Debug)]
pub struct GitOutput {
    pub status: i32,
    pub stdout: Vec<u8>,
    pub stderr: String,
}

impl From<Captured> for GitOutput {
    fn from(c: Captured) -> Self {
        GitOutput {
            status: c.status.code().unwrap_or(-1),
            stdout: c.stdout,
            stderr: String::from_utf8_lossy(&c.stderr).into_owned(),
        }
    }
}

impl GitOutput {
    pub fn stdout_line(&self) -> AppResult<String> {
        let text = String::from_utf8(self.stdout.clone()).map_err(|_| {
            AppError::new(
                ErrorCode::GitFailed,
                "Git returned a path or name that is not valid UTF-8.",
            )
        })?;
        Ok(text.strip_suffix('\n').unwrap_or(&text).to_string())
    }
}

#[derive(Debug, Clone)]
pub struct Git {
    pub exe: PathBuf,
    pub version: Version,
    env: EnvSource,
}

// Builds the child environment: every inherited `GIT_*` variable is dropped, because
// `GIT_DIR` / `GIT_WORK_TREE` and friends override `-C` and can select another repository.
pub fn isolated_env(parent: Vec<(OsString, OsString)>) -> Vec<(OsString, OsString)> {
    let mut env: Vec<(OsString, OsString)> = parent
        .into_iter()
        .filter(|(k, _)| !k.to_string_lossy().starts_with("GIT_"))
        .filter(|(k, _)| k != "LC_ALL" && k != "LANG" && k != "LANGUAGE")
        .collect();
    for (k, v) in [
        ("GIT_OPTIONAL_LOCKS", "0"),
        ("GIT_NO_LAZY_FETCH", "1"),
        ("GIT_TERMINAL_PROMPT", "0"),
        ("LC_ALL", "C"),
    ] {
        env.push((k.into(), v.into()));
    }
    env
}

pub fn spawn_error(err: &io::Error, exe: &Path) -> AppError {
    if err.kind() == io::ErrorKind::NotFound {
        AppError::new(ErrorCode::GitNotFound, "Git is not installed.").with_detail(exe.display().to_string())
    } else {
        AppError::new(ErrorCode::GitUnusable, "Git cannot be started.").with_detail(format!("{}: {err}", exe.display()))
    }
}

impl Git {
    pub fn new(exe: PathBuf, version: Version) -> Self {
        Self {
            exe,
            version,
            env: EnvSource::Process,
        }
    }

    #[cfg(test)]
    pub fn with_env(mut self, env: EnvSource) -> Self {
        self.env = env;
        self
    }

    pub fn command<S: AsRef<OsStr>>(&self, dir: &Path, args: &[S]) -> Command {
        let mut cmd = Command::new(&self.exe);
        cmd.env_clear().envs(isolated_env(self.env.vars()));
        // Test builds only: fixtures live inside this repository (see test_support).
        #[cfg(test)]
        cmd.env("GIT_CEILING_DIRECTORIES", crate::test_support::test_root());
        cmd.arg("-C").arg(dir).args(args);
        cmd
    }

    // Runs git and returns its status and output. A non-zero status is not an error here:
    // the caller decides what it means (for example `symbolic-ref` exit 1 = detached HEAD).
    pub fn run(&self, dir: &Path, args: &[&str]) -> AppResult<GitOutput> {
        let mut cmd = self.command(dir, args);
        cmd.stdin(Stdio::null()).stdout(Stdio::piped()).stderr(Stdio::piped());
        let out = spawn(&mut cmd)
            .and_then(|child| child.wait_with_output())
            .map_err(|e| spawn_error(&e, &self.exe))?;
        Ok(GitOutput {
            status: out.status.code().unwrap_or(-1),
            stdout: out.stdout,
            stderr: String::from_utf8_lossy(&out.stderr).into_owned(),
        })
    }

    // Like `run`, with a deadline and a size limit for each stream. Overflow, timeout and
    // read errors are errors, so a cut output never looks complete.
    pub fn run_limited(&self, dir: &Path, args: &[&str], timeout: Duration, max_bytes: usize) -> AppResult<GitOutput> {
        let what = args.first().copied().unwrap_or("");
        run_limited(self.command(dir, args), timeout, max_bytes)
            .map(GitOutput::from)
            .map_err(|e| self.limited_error(e, what, timeout))
    }

    pub fn limited_error(&self, err: Limited, what: &str, timeout: Duration) -> AppError {
        match err {
            Limited::Spawn(e) => spawn_error(&e, &self.exe),
            Limited::Timeout => AppError::new(
                ErrorCode::GitTimeout,
                format!(
                    "Git did not answer in {} seconds (git {what}).",
                    timeout.as_secs().max(1)
                ),
            ),
            Limited::TooLarge => AppError::new(
                ErrorCode::OutputTooLarge,
                format!("The output of git {what} is too large to show."),
            ),
            Limited::Io(e) => AppError::new(ErrorCode::GitFailed, format!("Cannot read the output of git {what}."))
                .with_detail(e.to_string()),
            Limited::Input(e) => AppError::new(ErrorCode::GitFailed, format!("Cannot write the input of git {what}."))
                .with_detail(e.to_string()),
            Limited::Cancelled => AppError::new(ErrorCode::GitFailed, format!("git {what} was stopped.")),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn keys(env: &[(OsString, OsString)]) -> Vec<String> {
        env.iter().map(|(k, _)| k.to_string_lossy().into_owned()).collect()
    }

    #[test]
    fn isolated_env_drops_inherited_git_vars_and_sets_ours() {
        let parent = vec![
            ("GIT_DIR".into(), "/x/.git".into()),
            ("GIT_WORK_TREE".into(), "/x".into()),
            ("GIT_CONFIG_PARAMETERS".into(), "'a.b=c'".into()),
            ("GIT_OPTIONAL_LOCKS".into(), "1".into()),
            ("LANG".into(), "de_DE.UTF-8".into()),
            ("HOME".into(), "/Users/me".into()),
            ("PATH".into(), "/usr/bin".into()),
        ];
        let env = isolated_env(parent);
        let k = keys(&env);
        assert!(!k.contains(&"GIT_DIR".to_string()));
        assert!(!k.contains(&"GIT_WORK_TREE".to_string()));
        assert!(!k.contains(&"GIT_CONFIG_PARAMETERS".to_string()));
        assert!(!k.contains(&"LANG".to_string()));
        assert!(k.contains(&"HOME".to_string()));
        assert!(k.contains(&"PATH".to_string()));
        let get = |name: &str| env.iter().find(|(k, _)| k == name).map(|(_, v)| v.clone());
        assert_eq!(get("GIT_OPTIONAL_LOCKS"), Some("0".into()));
        assert_eq!(get("GIT_NO_LAZY_FETCH"), Some("1".into()));
        assert_eq!(get("GIT_TERMINAL_PROMPT"), Some("0".into()));
        assert_eq!(get("LC_ALL"), Some("C".into()));
        assert_eq!(k.iter().filter(|k| *k == "GIT_OPTIONAL_LOCKS").count(), 1);
    }

    #[test]
    fn missing_executable_is_git_not_found() {
        let git = Git::new("/nonexistent/bin/git".into(), Version(2, 50, 0));
        let err = git.run(Path::new("/"), &["--version"]).unwrap_err();
        assert_eq!(err.code, ErrorCode::GitNotFound);
    }

    fn fake_git(dir: &Path, body: &str) -> Git {
        use std::os::unix::fs::PermissionsExt;
        let exe = dir.join("fake-git");
        std::fs::write(&exe, format!("#!/bin/sh\n{body}\n")).unwrap();
        std::fs::set_permissions(&exe, std::fs::Permissions::from_mode(0o755)).unwrap();
        Git::new(exe, Version(2, 50, 0))
    }

    #[test]
    fn run_limited_maps_timeout_and_overflow_to_error_codes() {
        let t = crate::test_support::tempdir();
        let slow = fake_git(t.path(), "sleep 5");
        let err = slow
            .run_limited(t.path(), &["log"], Duration::from_millis(200), 1024)
            .unwrap_err();
        assert_eq!(err.code, ErrorCode::GitTimeout);
        let big = fake_git(t.path(), "head -c 5000 /dev/zero");
        let err = big
            .run_limited(t.path(), &["for-each-ref"], Duration::from_secs(5), 1024)
            .unwrap_err();
        assert_eq!(err.code, ErrorCode::OutputTooLarge);
        let ok = fake_git(t.path(), "echo out; echo warn >&2; exit 1");
        let out = ok.run_limited(t.path(), &["x"], Duration::from_secs(5), 1024).unwrap();
        assert_eq!(
            (out.status, out.stdout.as_slice(), out.stderr.as_str()),
            (1, &b"out\n"[..], "warn\n")
        );
    }
}
