use std::io;
use std::path::Path;

use serde::Serialize;

use super::runner::{Git, Version};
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
                "{} is a bare repository. GitView opens repositories with a working tree.",
                path.display()
            ),
        ));
    }

    let top = git.run(path, &["rev-parse", "--show-toplevel"])?;
    if top.status != 0 {
        // Inside the .git folder: a repository, but no working tree here.
        return Err(AppError::new(
            ErrorCode::NotARepository,
            format!(
                "{} is inside a .git folder. Choose the repository folder.",
                path.display()
            ),
        )
        .with_detail(top.stderr));
    }
    let top = top.stdout_line()?;
    let root_path = std::fs::canonicalize(&top).map_err(|e| io_error(Path::new(&top), &e))?;
    let root = root_path
        .to_str()
        .ok_or_else(|| AppError::new(ErrorCode::GitFailed, "The repository path is not valid UTF-8."))?
        .to_string();

    if git.version < Version::NO_LAZY_FETCH {
        let partial = git.run(&root_path, &["config", "--get", "extensions.partialClone"])?;
        if partial.status == 0 {
            return Err(AppError::new(
                ErrorCode::PartialCloneUnsupported,
                "This repository is a partial clone. With Git older than 2.45, reading it can download objects, so GitView does not open it. Update Git to 2.45 or newer.",
            ));
        }
    }

    let name = root_path
        .file_name()
        .map(|n| n.to_string_lossy().into_owned())
        .unwrap_or_else(|| root.clone());
    let head = read_head(git, &root_path)?;
    Ok(RepositoryInfo { root, name, head })
}

fn check_folder(path: &Path) -> AppResult<()> {
    let meta = std::fs::metadata(path).map_err(|e| io_error(path, &e))?;
    if !meta.is_dir() {
        return Err(AppError::new(
            ErrorCode::NotADirectory,
            format!("{} is a file, not a folder.", path.display()),
        ));
    }
    std::fs::read_dir(path).map_err(|e| io_error(path, &e))?;
    Ok(())
}

fn io_error(path: &Path, err: &io::Error) -> AppError {
    match err.kind() {
        io::ErrorKind::NotFound => AppError::new(
            ErrorCode::PathNotFound,
            format!("Cannot open {}. The folder was moved or deleted.", path.display()),
        ),
        io::ErrorKind::PermissionDenied => AppError::new(
            ErrorCode::PermissionDenied,
            format!("GitView has no permission to read {}.", path.display()),
        ),
        _ => {
            AppError::new(ErrorCode::GitFailed, format!("Cannot read {}.", path.display())).with_detail(err.to_string())
        }
    }
}

pub fn classify_discovery_error(path: &Path, stderr: &str) -> AppError {
    if stderr.contains("detected dubious ownership") {
        AppError::new(
            ErrorCode::DubiousOwnership,
            format!(
                "Git does not trust {} because another user owns it. If you trust it, run in Terminal: git config --global --add safe.directory '{}'",
                path.display(),
                path.display()
            ),
        )
        .with_detail(stderr)
    } else if stderr.contains("not a git repository") {
        AppError::new(
            ErrorCode::NotARepository,
            format!(
                "{} is not a Git repository. Choose a folder that contains a Git repository, or a folder inside one.",
                path.display()
            ),
        )
    } else {
        AppError::new(ErrorCode::GitFailed, format!("Git cannot read {}.", path.display())).with_detail(stderr)
    }
}

fn read_head(git: &Git, root: &Path) -> AppResult<Head> {
    let sym = git.run(root, &["symbolic-ref", "-q", "HEAD"])?;
    match sym.status {
        0 => {
            let full = sym.stdout_line()?;
            let name = full.strip_prefix("refs/heads/").unwrap_or(&full).to_string();
            let verify = git.run(root, &["rev-parse", "-q", "--verify", "HEAD^{commit}"])?;
            Ok(Head::Branch {
                name,
                unborn: verify.status != 0,
            })
        }
        1 => {
            let oid = git.run_ok(root, &["rev-parse", "HEAD"])?.stdout_line()?;
            Ok(Head::Detached { oid })
        }
        _ => Err(AppError::new(ErrorCode::GitFailed, "Git cannot read HEAD.").with_detail(sym.stderr)),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::git::runner::EnvSource;
    use std::os::unix::fs::PermissionsExt;
    use std::path::PathBuf;
    use std::process::Command;

    fn git() -> Git {
        crate::git::locate::locate(&crate::git::locate::LocateEnv::from_system()).expect("git for tests")
    }

    /// Fixture commands: isolated from the caller's GIT_* variables and with test-local identity.
    fn sh(dir: &Path, args: &[&str]) -> String {
        let mut cmd = Command::new("git");
        for (k, _) in std::env::vars_os() {
            if k.to_string_lossy().starts_with("GIT_") {
                cmd.env_remove(k);
            }
        }
        let out = cmd
            .current_dir(dir)
            .args([
                "-c",
                "user.name=Test",
                "-c",
                "user.email=test@example.com",
                "-c",
                "init.defaultBranch=main",
            ])
            .args(["-c", "commit.gpgsign=false", "-c", "protocol.file.allow=always"])
            .args(args)
            .output()
            .unwrap();
        assert!(
            out.status.success(),
            "git {args:?}: {}",
            String::from_utf8_lossy(&out.stderr)
        );
        String::from_utf8_lossy(&out.stdout).trim().to_string()
    }

    fn repo_with_commit(dir: &Path) {
        std::fs::create_dir_all(dir).unwrap();
        sh(dir, &["init", "-q"]);
        std::fs::write(dir.join("a.txt"), "a\n").unwrap();
        sh(dir, &["add", "."]);
        sh(dir, &["commit", "-q", "-m", "first"]);
    }

    fn canon(p: &Path) -> String {
        std::fs::canonicalize(p).unwrap().to_str().unwrap().to_string()
    }

    #[test]
    fn opens_repository_root() {
        let t = tempfile::tempdir().unwrap();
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
        let t = tempfile::tempdir().unwrap();
        repo_with_commit(t.path());
        let sub = t.path().join("src/deep");
        std::fs::create_dir_all(&sub).unwrap();
        assert_eq!(open_repository(&git(), &sub).unwrap().root, canon(t.path()));
    }

    #[test]
    fn path_with_spaces_and_unicode() {
        let t = tempfile::tempdir().unwrap();
        let dir = t.path().join("my repo é 日本");
        repo_with_commit(&dir);
        let info = open_repository(&git(), &dir).unwrap();
        assert_eq!(info.name, "my repo é 日本");
        assert_eq!(info.root, canon(&dir));
    }

    #[test]
    fn plain_folder_is_not_a_repository() {
        let t = tempfile::tempdir().unwrap();
        let err = open_repository(&git(), t.path()).unwrap_err();
        assert_eq!(err.code, ErrorCode::NotARepository);
    }

    #[test]
    fn regular_file_is_not_a_directory() {
        let t = tempfile::tempdir().unwrap();
        let f = t.path().join("file.txt");
        std::fs::write(&f, "x").unwrap();
        assert_eq!(open_repository(&git(), &f).unwrap_err().code, ErrorCode::NotADirectory);
    }

    #[test]
    fn missing_path_is_path_not_found() {
        let t = tempfile::tempdir().unwrap();
        let err = open_repository(&git(), &t.path().join("gone")).unwrap_err();
        assert_eq!(err.code, ErrorCode::PathNotFound);
    }

    #[test]
    fn unreadable_folder_is_permission_denied() {
        let t = tempfile::tempdir().unwrap();
        let dir = t.path().join("locked");
        std::fs::create_dir(&dir).unwrap();
        std::fs::set_permissions(&dir, std::fs::Permissions::from_mode(0o000)).unwrap();
        let result = open_repository(&git(), &dir);
        std::fs::set_permissions(&dir, std::fs::Permissions::from_mode(0o755)).unwrap();
        assert_eq!(result.unwrap_err().code, ErrorCode::PermissionDenied);
    }

    #[test]
    fn bare_repository_is_rejected() {
        let t = tempfile::tempdir().unwrap();
        sh(t.path(), &["init", "-q", "--bare"]);
        assert_eq!(
            open_repository(&git(), t.path()).unwrap_err().code,
            ErrorCode::BareRepository
        );
    }

    #[test]
    fn inside_dot_git_is_not_a_repository() {
        let t = tempfile::tempdir().unwrap();
        repo_with_commit(t.path());
        let err = open_repository(&git(), &t.path().join(".git")).unwrap_err();
        assert_eq!(err.code, ErrorCode::NotARepository);
    }

    #[test]
    fn unborn_head() {
        let t = tempfile::tempdir().unwrap();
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
        let t = tempfile::tempdir().unwrap();
        repo_with_commit(t.path());
        let oid = sh(t.path(), &["rev-parse", "HEAD"]);
        sh(t.path(), &["checkout", "-q", "--detach"]);
        assert_eq!(open_repository(&git(), t.path()).unwrap().head, Head::Detached { oid });
    }

    #[test]
    fn linked_worktree_has_its_own_root() {
        let t = tempfile::tempdir().unwrap();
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
        let t = tempfile::tempdir().unwrap();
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
        let t = tempfile::tempdir().unwrap();
        let real = t.path().join("real");
        repo_with_commit(&real);
        let link = t.path().join("link");
        std::os::unix::fs::symlink(&real, &link).unwrap();
        assert_eq!(open_repository(&git(), &link).unwrap().root, canon(&real));
    }

    #[test]
    fn inherited_git_dir_does_not_select_another_repository() {
        let t = tempfile::tempdir().unwrap();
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
        let t = tempfile::tempdir().unwrap();
        repo_with_commit(t.path());
        sh(t.path(), &["checkout", "-q", "--detach"]);
        assert_eq!(git().run(t.path(), &["symbolic-ref", "-q", "HEAD"]).unwrap().status, 1);
        let plain = tempfile::tempdir().unwrap();
        assert_eq!(
            git().run(plain.path(), &["symbolic-ref", "-q", "HEAD"]).unwrap().status,
            128
        );
    }

    #[test]
    fn partial_clone_refused_on_old_git() {
        let t = tempfile::tempdir().unwrap();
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
    fn classifies_dubious_ownership() {
        let err = classify_discovery_error(
            &PathBuf::from("/srv/repo"),
            "fatal: detected dubious ownership in repository at '/srv/repo'\n",
        );
        assert_eq!(err.code, ErrorCode::DubiousOwnership);
        assert!(err.message.contains("safe.directory"));
        assert_eq!(
            classify_discovery_error(Path::new("/x"), "fatal: bad config line 1").code,
            ErrorCode::GitFailed
        );
    }
}
