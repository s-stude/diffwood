use std::io;
use std::path::Path;
use std::time::{Duration, Instant};

use serde::Serialize;

use super::runner::{Git, GitOutput, Version};
use crate::error::{AppError, AppResult, ErrorCode};

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(tag = "kind", rename_all = "lowercase")]
pub enum Head {
    Branch { name: String, unborn: bool },
    Detached { oid: String },
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct RepositoryInfo {
    pub root: String,
    pub name: String,
    pub head: Head,
}

pub fn open_repository(git: &Git, path: &Path) -> AppResult<RepositoryInfo> {
    check_folder(path)?;

    let bare = git.run(path, &["rev-parse", "--is-bare-repository"])?;
    if bare.status != 0 {
        return Err(classify_discovery_error(path, &bare.stderr));
    }
    if bare.stdout_line()? == "true" {
        return Err(AppError::new(
            ErrorCode::BareRepository,
            format!(
                "{} is a bare repository. {} opens repositories with a working tree.",
                display_path(path),
                crate::PRODUCT_NAME
            ),
        ));
    }

    let top = git.run(path, &["rev-parse", "--show-toplevel"])?;
    if top.status != 0 {
        if has_fatal(&top.stderr, "fatal: this operation must be run in a work tree") {
            return Err(AppError::new(
                ErrorCode::NotARepository,
                format!(
                    "{} is inside a .git folder. Choose the repository folder.",
                    display_path(path)
                ),
            ));
        }
        return Err(
            AppError::new(ErrorCode::GitFailed, format!("Git cannot read {}.", display_path(path)))
                .with_detail(top.stderr),
        );
    }
    let top = top.stdout_line()?;
    let root_path = std::fs::canonicalize(&top).map_err(|e| io_error(Path::new(&top), &e))?;
    let root = root_path
        .to_str()
        .ok_or_else(|| AppError::new(ErrorCode::GitFailed, "The repository path is not valid UTF-8."))?
        .to_string();

    if git.version < Version::NO_LAZY_FETCH && is_partial_clone(git, &root_path)? {
        return Err(AppError::new(
            ErrorCode::PartialCloneUnsupported,
            format!(
                "This repository is a partial clone. With Git older than 2.45, reading it can download objects, so {} does not open it. Update Git to 2.45 or newer.",
                crate::PRODUCT_NAME
            ),
        ));
    }

    let name = root_path
        .file_name()
        .map(|n| n.to_string_lossy().into_owned())
        .unwrap_or_else(|| root.clone());
    let head = read_head(&|args| git.run(&root_path, args))?;
    Ok(RepositoryInfo { root, name, head })
}

const INFO_TIMEOUT: Duration = Duration::from_secs(15);
const INFO_MAX_BYTES: usize = 1 << 20;

// HEAD and name of a repository that is open already: no access-question wait any more,
// so the reads share one deadline.
pub fn get_repository_info(git: &Git, root: &Path) -> AppResult<RepositoryInfo> {
    check_folder(root)?;
    let deadline = Instant::now() + INFO_TIMEOUT;
    let head = read_head(&|args| {
        let left = deadline.saturating_duration_since(Instant::now());
        if left.is_zero() {
            return Err(AppError::new(
                ErrorCode::GitTimeout,
                format!("Git did not answer in {} seconds.", INFO_TIMEOUT.as_secs()),
            ));
        }
        git.run_limited(root, args, left, INFO_MAX_BYTES)
    })?;
    let root_str = root
        .to_str()
        .ok_or_else(|| AppError::new(ErrorCode::GitFailed, "The repository path is not valid UTF-8."))?
        .to_string();
    let name = root
        .file_name()
        .map(|n| n.to_string_lossy().into_owned())
        .unwrap_or_else(|| root_str.clone());
    Ok(RepositoryInfo {
        root: root_str,
        name,
        head,
    })
}

// A path in a user message: the home folder shows as `~` (whole components only). Details and logs
// keep the full path.
fn display_path(path: &Path) -> String {
    shown_path(path, crate::settings_file::home_dir().as_deref())
}

fn shown_path(path: &Path, home: Option<&Path>) -> String {
    let home = home.filter(|h| h.is_absolute() && h.parent().is_some());
    match home.and_then(|h| path.strip_prefix(h).ok()) {
        Some(rest) if rest.as_os_str().is_empty() => "~".to_string(),
        Some(rest) => format!("~/{}", rest.display()),
        None => path.display().to_string(),
    }
}

fn check_folder(path: &Path) -> AppResult<()> {
    let meta = std::fs::metadata(path).map_err(|e| io_error(path, &e))?;
    if !meta.is_dir() {
        return Err(AppError::new(
            ErrorCode::NotADirectory,
            format!("{} is a file, not a folder.", display_path(path)),
        ));
    }
    std::fs::read_dir(path).map_err(|e| io_error(path, &e))?;
    Ok(())
}

fn io_error(path: &Path, err: &io::Error) -> AppError {
    match err.kind() {
        io::ErrorKind::NotFound => AppError::new(
            ErrorCode::PathNotFound,
            format!("Cannot open {}. The folder was moved or deleted.", display_path(path)),
        ),
        io::ErrorKind::PermissionDenied => AppError::new(
            ErrorCode::PermissionDenied,
            format!(
                "{} has no permission to read {}. Allow access in System Settings → Privacy & Security → Files and Folders, then open it again.",
                crate::PRODUCT_NAME,
                display_path(path)
            ),
        ),
        _ => AppError::new(ErrorCode::GitFailed, format!("Cannot read {}.", display_path(path)))
            .with_detail(err.to_string()),
    }
}

// True when a line of stderr starts with `prefix`. Matching whole lines, not substrings,
// keeps a path that contains the same words from changing the result.
fn has_fatal(stderr: &str, prefix: &str) -> bool {
    stderr.lines().any(|l| l.starts_with(prefix))
}

// Any of the three promisor forms Git accepts: `extensions.partialClone`,
// `remote.<name>.partialCloneFilter`, or `remote.<name>.promisor` = true.
fn is_partial_clone(git: &Git, root: &Path) -> AppResult<bool> {
    let keys = git.run(
        root,
        &[
            "config",
            "--get-regexp",
            r"^(extensions\.partialclone|remote\..+\.partialclonefilter)$",
        ],
    )?;
    match keys.status {
        0 => return Ok(true),
        1 => {}
        _ => return Err(config_error(keys.stderr)),
    }
    let promisor = git.run(
        root,
        &["config", "--type=bool", "--get-regexp", r"^remote\..+\.promisor$"],
    )?;
    match promisor.status {
        0 => Ok(String::from_utf8_lossy(&promisor.stdout)
            .lines()
            .any(|l| l.ends_with(" true"))),
        1 => Ok(false),
        _ => Err(config_error(promisor.stderr)),
    }
}

fn config_error(stderr: String) -> AppError {
    AppError::new(ErrorCode::GitFailed, "Git cannot read the repository configuration.").with_detail(stderr)
}

pub fn classify_discovery_error(path: &Path, stderr: &str) -> AppError {
    if has_fatal(stderr, "fatal: detected dubious ownership") {
        AppError::new(
            ErrorCode::DubiousOwnership,
            format!(
                "Git does not trust the repository at {} because another user owns the folder. If you trust it, add it to Git's safe.directory setting (see git help config).",
                display_path(path)
            ),
        )
        .with_detail(stderr)
    } else if has_fatal(stderr, "fatal: not a git repository") {
        AppError::new(
            ErrorCode::NotARepository,
            format!(
                "{} is not a Git repository. Choose a folder that contains a Git repository, or a folder inside one.",
                display_path(path)
            ),
        )
    } else {
        AppError::new(ErrorCode::GitFailed, format!("Git cannot read {}.", display_path(path))).with_detail(stderr)
    }
}

type RunGit<'a> = dyn Fn(&[&str]) -> AppResult<GitOutput> + 'a;

fn read_head(run: &RunGit) -> AppResult<Head> {
    let sym = run(&["symbolic-ref", "-q", "HEAD"])?;
    match sym.status {
        0 => {
            let full = sym.stdout_line()?;
            let name = full.strip_prefix("refs/heads/").unwrap_or(&full).to_string();
            // Unborn only when the branch ref does not exist (exit 1). A ref to a missing object is an error (128).
            let exists = run(&["show-ref", "--verify", "-q", &full])?;
            match exists.status {
                1 => return Ok(Head::Branch { name, unborn: true }),
                0 => {}
                _ => {
                    return Err(
                        AppError::new(ErrorCode::GitFailed, format!("Git cannot read the branch {name}."))
                            .with_detail(exists.stderr),
                    );
                }
            }
            let commit = run(&["rev-parse", "-q", "--verify", "HEAD^{commit}"])?;
            if commit.status != 0 {
                return Err(AppError::new(
                    ErrorCode::GitFailed,
                    format!("HEAD points to {name}, but its commit cannot be read."),
                )
                .with_detail(commit.stderr));
            }
            Ok(Head::Branch { name, unborn: false })
        }
        1 => {
            let out = run(&["rev-parse", "HEAD"])?;
            if out.status != 0 {
                return Err(AppError::new(ErrorCode::GitFailed, "Git cannot read HEAD.").with_detail(out.stderr));
            }
            let oid = out.stdout_line()?;
            Ok(Head::Detached { oid })
        }
        _ => Err(AppError::new(ErrorCode::GitFailed, "Git cannot read HEAD.").with_detail(sym.stderr)),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::git::runner::EnvSource;
    use crate::test_support::{git, repo_with_commit, sh};
    use std::os::unix::fs::PermissionsExt;
    use std::path::PathBuf;

    fn canon(p: &Path) -> String {
        std::fs::canonicalize(p).unwrap().to_str().unwrap().to_string()
    }

    #[test]
    fn opens_repository_root() {
        let t = crate::test_support::tempdir();
        repo_with_commit(t.path());
        let info = open_repository(&git(), t.path()).unwrap();
        assert_eq!(info.root, canon(t.path()));
        assert_eq!(
            info.head,
            Head::Branch {
                name: "main".into(),
                unborn: false
            }
        );
    }

    #[test]
    fn subfolder_opens_root() {
        let t = crate::test_support::tempdir();
        repo_with_commit(t.path());
        let sub = t.path().join("src/deep");
        std::fs::create_dir_all(&sub).unwrap();
        assert_eq!(open_repository(&git(), &sub).unwrap().root, canon(t.path()));
    }

    #[test]
    fn path_with_spaces_and_unicode() {
        let t = crate::test_support::tempdir();
        let dir = t.path().join("my repo é 日本");
        repo_with_commit(&dir);
        let info = open_repository(&git(), &dir).unwrap();
        assert_eq!(info.name, "my repo é 日本");
        assert_eq!(info.root, canon(&dir));
    }

    #[test]
    fn plain_folder_is_not_a_repository() {
        let t = crate::test_support::tempdir();
        let err = open_repository(&git(), t.path()).unwrap_err();
        assert_eq!(err.code, ErrorCode::NotARepository);
    }

    #[test]
    fn regular_file_is_not_a_directory() {
        let t = crate::test_support::tempdir();
        let f = t.path().join("file.txt");
        std::fs::write(&f, "x").unwrap();
        assert_eq!(open_repository(&git(), &f).unwrap_err().code, ErrorCode::NotADirectory);
    }

    #[test]
    fn missing_path_is_path_not_found() {
        let t = crate::test_support::tempdir();
        let err = open_repository(&git(), &t.path().join("gone")).unwrap_err();
        assert_eq!(err.code, ErrorCode::PathNotFound);
    }

    #[test]
    fn unreadable_folder_is_permission_denied() {
        let t = crate::test_support::tempdir();
        let dir = t.path().join("locked");
        std::fs::create_dir(&dir).unwrap();
        std::fs::set_permissions(&dir, std::fs::Permissions::from_mode(0o000)).unwrap();
        let result = open_repository(&git(), &dir);
        std::fs::set_permissions(&dir, std::fs::Permissions::from_mode(0o755)).unwrap();
        let err = result.unwrap_err();
        assert_eq!(err.code, ErrorCode::PermissionDenied);
        assert!(
            err.message.contains("Privacy & Security → Files and Folders"),
            "{}",
            err.message
        );
    }

    #[test]
    fn home_folder_shows_as_tilde() {
        let home = Some(Path::new("/Users/ab"));
        assert_eq!(shown_path(Path::new("/Users/ab/src/x"), home), "~/src/x");
        assert_eq!(shown_path(Path::new("/Users/ab"), home), "~");
        assert_eq!(shown_path(Path::new("/Users/abc/x"), home), "/Users/abc/x");
        assert_eq!(shown_path(Path::new("/opt/x"), home), "/opt/x");
        assert_eq!(shown_path(Path::new("/Users/ab/x"), None), "/Users/ab/x");
        assert_eq!(shown_path(Path::new("/x"), Some(Path::new("/"))), "/x");
        assert_eq!(shown_path(Path::new("/x"), Some(Path::new(""))), "/x");
    }

    #[test]
    fn bare_repository_is_rejected() {
        let t = crate::test_support::tempdir();
        sh(t.path(), &["init", "-q", "--bare"]);
        assert_eq!(
            open_repository(&git(), t.path()).unwrap_err().code,
            ErrorCode::BareRepository
        );
    }

    #[test]
    fn inside_dot_git_is_not_a_repository() {
        let t = crate::test_support::tempdir();
        repo_with_commit(t.path());
        let err = open_repository(&git(), &t.path().join(".git")).unwrap_err();
        assert_eq!(err.code, ErrorCode::NotARepository);
    }

    #[test]
    fn unborn_head() {
        let t = crate::test_support::tempdir();
        sh(t.path(), &["init", "-q"]);
        let info = open_repository(&git(), t.path()).unwrap();
        assert_eq!(
            info.head,
            Head::Branch {
                name: "main".into(),
                unborn: true
            }
        );
    }

    #[test]
    fn detached_head() {
        let t = crate::test_support::tempdir();
        repo_with_commit(t.path());
        let oid = sh(t.path(), &["rev-parse", "HEAD"]);
        sh(t.path(), &["checkout", "-q", "--detach"]);
        assert_eq!(open_repository(&git(), t.path()).unwrap().head, Head::Detached { oid });
    }

    #[test]
    fn linked_worktree_has_its_own_root() {
        let t = crate::test_support::tempdir();
        let main = t.path().join("main");
        repo_with_commit(&main);
        let wt = t.path().join("wt");
        sh(&main, &["worktree", "add", "-q", "-b", "feature", wt.to_str().unwrap()]);
        let info = open_repository(&git(), &wt).unwrap();
        assert_eq!(info.root, canon(&wt));
        assert_eq!(
            info.head,
            Head::Branch {
                name: "feature".into(),
                unborn: false
            }
        );
    }

    #[test]
    fn submodule_opens_submodule_root() {
        let t = crate::test_support::tempdir();
        let lib = t.path().join("lib");
        repo_with_commit(&lib);
        let app = t.path().join("app");
        repo_with_commit(&app);
        sh(&app, &["submodule", "add", "-q", lib.to_str().unwrap(), "vendor/lib"]);
        let sub = app.join("vendor/lib");
        assert!(sub.join(".git").is_file());
        assert_eq!(open_repository(&git(), &sub).unwrap().root, canon(&sub));
    }

    #[test]
    fn symlink_resolves_to_canonical_root() {
        let t = crate::test_support::tempdir();
        let real = t.path().join("real");
        repo_with_commit(&real);
        let link = t.path().join("link");
        std::os::unix::fs::symlink(&real, &link).unwrap();
        assert_eq!(open_repository(&git(), &link).unwrap().root, canon(&real));
    }

    #[test]
    fn inherited_git_dir_does_not_select_another_repository() {
        let t = crate::test_support::tempdir();
        let other = t.path().join("other");
        repo_with_commit(&other);
        let plain = t.path().join("plain");
        std::fs::create_dir(&plain).unwrap();
        let mut vars: Vec<_> = std::env::vars_os().collect();
        vars.push(("GIT_DIR".into(), other.join(".git").into_os_string()));
        vars.push(("GIT_WORK_TREE".into(), other.clone().into_os_string()));
        let isolated = git().with_env(EnvSource::Fixed(vars));
        assert_eq!(
            open_repository(&isolated, &plain).unwrap_err().code,
            ErrorCode::NotARepository
        );
    }

    #[test]
    fn symbolic_ref_exit_1_is_kept_apart_from_128() {
        let t = crate::test_support::tempdir();
        repo_with_commit(t.path());
        sh(t.path(), &["checkout", "-q", "--detach"]);
        assert_eq!(git().run(t.path(), &["symbolic-ref", "-q", "HEAD"]).unwrap().status, 1);
        let plain = crate::test_support::tempdir();
        assert_eq!(
            git().run(plain.path(), &["symbolic-ref", "-q", "HEAD"]).unwrap().status,
            128
        );
    }

    #[test]
    fn partial_clone_refused_on_old_git() {
        let t = crate::test_support::tempdir();
        repo_with_commit(t.path());
        sh(t.path(), &["config", "extensions.partialClone", "origin"]);
        let real = git();
        let old = Git::new(real.exe.clone(), Version(2, 40, 0));
        assert_eq!(
            open_repository(&old, t.path()).unwrap_err().code,
            ErrorCode::PartialCloneUnsupported
        );
        assert!(open_repository(&real, t.path()).is_ok() || real.version < Version::NO_LAZY_FETCH);
    }

    #[test]
    fn partial_clone_forms_are_refused_on_old_git() {
        let real = git();
        let old = Git::new(real.exe.clone(), Version(2, 40, 0));
        for (key, value, refused) in [
            ("remote.origin.promisor", "true", true),
            ("remote.origin.promisor", "yes", true),
            ("remote.origin.partialCloneFilter", "blob:none", true),
            ("remote.origin.promisor", "false", false),
        ] {
            let t = crate::test_support::tempdir();
            repo_with_commit(t.path());
            sh(t.path(), &["config", key, value]);
            let r = open_repository(&old, t.path());
            if refused {
                assert_eq!(r.unwrap_err().code, ErrorCode::PartialCloneUnsupported, "{key}={value}");
            } else {
                assert!(r.is_ok(), "{key}={value}: {r:?}");
            }
        }
    }

    #[test]
    fn unreadable_promisor_value_is_git_failed() {
        let t = crate::test_support::tempdir();
        repo_with_commit(t.path());
        sh(t.path(), &["config", "remote.origin.promisor", "maybe"]);
        let real = git();
        let old = Git::new(real.exe.clone(), Version(2, 40, 0));
        assert_eq!(open_repository(&old, t.path()).unwrap_err().code, ErrorCode::GitFailed);
    }

    #[test]
    fn head_on_a_missing_commit_is_git_failed_not_unborn() {
        let t = crate::test_support::tempdir();
        repo_with_commit(t.path());
        std::fs::write(
            t.path().join(".git/refs/heads/main"),
            "1111111111111111111111111111111111111111\n",
        )
        .unwrap();
        let _ = std::fs::remove_file(t.path().join(".git/packed-refs"));
        assert_eq!(
            open_repository(&git(), t.path()).unwrap_err().code,
            ErrorCode::GitFailed
        );
    }

    #[test]
    fn classifies_by_whole_lines_only() {
        let in_path = "fatal: bad config line 1 in file /x/not a git repository/config";
        assert_eq!(
            classify_discovery_error(Path::new("/x"), in_path).code,
            ErrorCode::GitFailed
        );
        let with_warning = "warning: something\nfatal: not a git repository (or any of the parent directories): .git";
        assert_eq!(
            classify_discovery_error(Path::new("/x"), with_warning).code,
            ErrorCode::NotARepository
        );
    }

    #[test]
    fn classifies_dubious_ownership() {
        let err = classify_discovery_error(
            &PathBuf::from("/srv/repo"),
            "fatal: detected dubious ownership in repository at '/srv/repo'\n",
        );
        assert_eq!(err.code, ErrorCode::DubiousOwnership);
        assert!(err.message.contains("safe.directory"));
        assert!(!err.message.contains("git config --global"));
        assert_eq!(
            classify_discovery_error(Path::new("/x"), "fatal: bad config line 1").code,
            ErrorCode::GitFailed
        );
    }

    #[test]
    fn repository_info_reads_head_again() {
        let t = crate::test_support::tempdir();
        repo_with_commit(t.path());
        let root = std::fs::canonicalize(t.path()).unwrap();
        let info = get_repository_info(&git(), &root).unwrap();
        assert_eq!(info.root, canon(t.path()));
        assert_eq!(info.name, root.file_name().unwrap().to_string_lossy());
        assert_eq!(
            info.head,
            Head::Branch {
                name: "main".into(),
                unborn: false
            }
        );
        sh(t.path(), &["checkout", "-q", "--detach"]);
        let oid = sh(t.path(), &["rev-parse", "HEAD"]);
        assert_eq!(get_repository_info(&git(), &root).unwrap().head, Head::Detached { oid });
    }

    #[test]
    fn repository_info_of_a_removed_folder_is_path_not_found() {
        let t = crate::test_support::tempdir();
        let gone = t.path().join("gone");
        assert_eq!(
            get_repository_info(&git(), &gone).unwrap_err().code,
            ErrorCode::PathNotFound
        );
    }
}
