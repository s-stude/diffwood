//! Test fixtures live in `<project>/tmp/rust-tests` (project rule: no system /tmp).
//! That folder is inside this repository, so test builds of the Git runner add
//! `GIT_CEILING_DIRECTORIES` for it: discovery stops there and does not find the project's `.git`.

use std::path::PathBuf;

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
