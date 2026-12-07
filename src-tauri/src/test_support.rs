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
    sh_input(dir, args, None)
}

// The same, with bytes on stdin (for paths that are not UTF-8: `update-index -z --index-info`).
pub fn sh_input(dir: &Path, args: &[&str], input: Option<&[u8]>) -> String {
    use std::io::Write;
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
        .stdin(if input.is_some() {
            std::process::Stdio::piped()
        } else {
            std::process::Stdio::null()
        })
        .stdout(std::process::Stdio::piped())
        .stderr(std::process::Stdio::piped());
    let mut child = crate::git::process::spawn(&mut cmd).unwrap();
    if let (Some(bytes), Some(mut stdin)) = (input, child.stdin.take()) {
        stdin.write_all(bytes).unwrap();
    }
    let out = child.wait_with_output().unwrap();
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

// Fake executables are kept by content in `tmp/rust-tests/fakes`: macOS checks each new
// executable on its first start (about 170 ms, one at a time), so new scripts in every run slow
// down the timing tests of other modules.
pub fn cached_script(body: &str) -> PathBuf {
    use std::hash::{Hash, Hasher};
    use std::os::unix::fs::PermissionsExt;
    use std::sync::atomic::{AtomicUsize, Ordering};
    let mut hasher = std::collections::hash_map::DefaultHasher::new();
    body.hash(&mut hasher);
    let dir = test_root().join("fakes");
    std::fs::create_dir_all(&dir).unwrap();
    let exe = dir.join(format!("git-{:016x}", hasher.finish()));
    if std::fs::read_to_string(&exe).ok().as_deref() != Some(body) {
        static N: AtomicUsize = AtomicUsize::new(0);
        let tmp = dir.join(format!(
            ".new-{}-{}",
            std::process::id(),
            N.fetch_add(1, Ordering::SeqCst)
        ));
        std::fs::write(&tmp, body).unwrap();
        std::fs::set_permissions(&tmp, std::fs::Permissions::from_mode(0o755)).unwrap();
        std::fs::rename(&tmp, &exe).unwrap();
    }
    exe
}
