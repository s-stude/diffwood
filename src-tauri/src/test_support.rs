// Test fixtures live in `<project>/tmp/rust-tests` (project rule: no system /tmp).
// That folder is inside this repository, so test builds of the Git runner add
// `GIT_CEILING_DIRECTORIES` for it: discovery stops there and does not find the project's `.git`.

use std::path::{Path, PathBuf};
use std::process::Command;

pub fn test_root() -> PathBuf {
    let root = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../tmp/rust-tests");
    std::fs::create_dir_all(&root).expect("create tmp/rust-tests");
    std::fs::canonicalize(root).expect("canonical tmp/rust-tests")
}

pub fn tempdir() -> tempfile::TempDir {
    tempfile::Builder::new()
        .prefix("t")
        .tempdir_in(test_root())
        .expect("temp dir in tmp/rust-tests")
}

pub fn git() -> crate::git::Git {
    crate::git::locate::locate(&crate::git::locate::LocateEnv::from_system()).expect("git for tests")
}

// Fixture commands: isolated from the caller's GIT_* variables and with test-local identity.
pub fn sh(dir: &Path, args: &[&str]) -> String {
    let mut cmd = Command::new("git");
    for (k, _) in std::env::vars_os() {
        if k.to_string_lossy().starts_with("GIT_") {
            cmd.env_remove(k);
        }
    }
    cmd.env("GIT_CEILING_DIRECTORIES", test_root())
        .current_dir(dir)
        .args([
            "-c",
            "user.name=Test",
            "-c",
            "user.email=test@example.com",
            "-c",
            "init.defaultBranch=main",
        ])
        .args([
            "-c",
            "commit.gpgsign=false",
            "-c",
            "tag.gpgsign=false",
            "-c",
            "protocol.file.allow=always",
        ])
        .args(args)
        .stdin(std::process::Stdio::null())
        .stdout(std::process::Stdio::piped())
        .stderr(std::process::Stdio::piped());
    let out = crate::git::process::spawn(&mut cmd)
        .and_then(|c| c.wait_with_output())
        .unwrap();
    assert!(
        out.status.success(),
        "git {args:?}: {}",
        String::from_utf8_lossy(&out.stderr)
    );
    String::from_utf8_lossy(&out.stdout).trim().to_string()
}

pub fn repo_with_commit(dir: &Path) {
    std::fs::create_dir_all(dir).unwrap();
    sh(dir, &["init", "-q"]);
    std::fs::write(dir.join("a.txt"), "a\n").unwrap();
    sh(dir, &["add", "."]);
    sh(dir, &["commit", "-q", "-m", "first"]);
}
