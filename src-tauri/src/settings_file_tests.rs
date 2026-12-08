use std::fs;
use std::os::unix::fs::{PermissionsExt, symlink};
use std::path::{Path, PathBuf};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use super::*;
use crate::test_support::tempdir;

const NEW: &str = "com.example.new";
const OLD: &str = "dev.gitview.app";

fn at(secs: u64) -> SystemTime {
    UNIX_EPOCH + Duration::from_secs(secs)
}

fn now() -> SystemTime {
    at(1_765_000_000)
}

fn write(path: &Path, bytes: &[u8]) {
    fs::create_dir_all(path.parent().unwrap()).unwrap();
    fs::write(path, bytes).unwrap();
}

fn settings(base: &Path, id: &str) -> PathBuf {
    base.join(id).join(SETTINGS_FILE)
}

fn listing(dir: &Path) -> Vec<String> {
    let mut names: Vec<String> = match fs::read_dir(dir) {
        Ok(rd) => rd
            .map(|e| e.unwrap().file_name().to_string_lossy().into_owned())
            .collect(),
        Err(_) => vec![],
    };
    names.sort();
    names
}

struct Snapshot {
    bytes: Vec<u8>,
    mode: u32,
    mtime: SystemTime,
}

fn snapshot(path: &Path) -> Snapshot {
    let meta = fs::metadata(path).unwrap();
    Snapshot {
        bytes: fs::read(path).unwrap(),
        mode: meta.permissions().mode(),
        mtime: meta.modified().unwrap(),
    }
}

fn assert_unchanged(path: &Path, before: &Snapshot) {
    let after = snapshot(path);
    assert_eq!(after.bytes, before.bytes);
    assert_eq!(after.mode, before.mode);
    assert_eq!(after.mtime, before.mtime);
}

fn chmod(path: &Path, mode: u32) {
    fs::set_permissions(path, fs::Permissions::from_mode(mode)).unwrap();
}

#[test]
fn copies_the_old_file_byte_for_byte_and_leaves_it_unchanged() {
    let t = tempdir();
    let old = settings(t.path(), OLD);
    write(&old, br#"{"recentRepositories":["/r/a"],"lastRepository":"/r/a"}"#);
    let before = snapshot(&old);
    let p = preflight(Some(t.path()), NEW, &[OLD], now());
    assert!(p.store_allowed);
    assert_eq!(p.store_path, settings(t.path(), NEW));
    assert_eq!(p.notice, None);
    assert_eq!(fs::read(settings(t.path(), NEW)).unwrap(), before.bytes);
    assert_unchanged(&old, &before);
    assert_eq!(listing(&t.path().join(NEW)), vec![SETTINGS_FILE]);
    assert_eq!(listing(&t.path().join(OLD)), vec![SETTINGS_FILE]);
}

#[test]
fn an_existing_destination_is_never_replaced() {
    for existing in [&b"{}"[..], br#"{"recentRepositories":[]}"#] {
        let t = tempdir();
        write(&settings(t.path(), OLD), br#"{"lastRepository":"/r/old"}"#);
        write(&settings(t.path(), NEW), existing);
        let old_before = snapshot(&settings(t.path(), OLD));
        let new_before = snapshot(&settings(t.path(), NEW));
        assert_eq!(migrate(t.path(), NEW, &[OLD]).unwrap(), Migration::DestinationExists);
        let p = preflight(Some(t.path()), NEW, &[OLD], now());
        assert!(p.store_allowed);
        assert_unchanged(&settings(t.path(), OLD), &old_before);
        assert_unchanged(&settings(t.path(), NEW), &new_before);
        assert_eq!(listing(&t.path().join(NEW)), vec![SETTINGS_FILE]);
    }
}

#[test]
fn nothing_is_created_when_no_file_exists() {
    let t = tempdir();
    let p = preflight(Some(t.path()), NEW, &[OLD], now());
    assert!(p.store_allowed);
    assert_eq!(p.notice, None);
    assert!(listing(t.path()).is_empty());
}

#[test]
fn the_first_present_old_identifier_is_copied() {
    let t = tempdir();
    write(&settings(t.path(), "b.old"), b"{\"from\":\"b\"}");
    write(&settings(t.path(), "c.old"), b"{\"from\":\"c\"}");
    let r = migrate(t.path(), NEW, &["a.old", "b.old", "c.old"]).unwrap();
    assert_eq!(r, Migration::Copied(settings(t.path(), "b.old")));
    assert_eq!(fs::read(settings(t.path(), NEW)).unwrap(), b"{\"from\":\"b\"}");
}

#[test]
fn a_stale_migrating_file_is_replaced() {
    let t = tempdir();
    write(&settings(t.path(), OLD), b"{\"a\":1}");
    write(&t.path().join(NEW).join("settings.json.migrating"), b"half writ");
    let p = preflight(Some(t.path()), NEW, &[OLD], now());
    assert!(p.store_allowed);
    assert_eq!(fs::read(settings(t.path(), NEW)).unwrap(), b"{\"a\":1}");
    assert_eq!(listing(&t.path().join(NEW)), vec![SETTINGS_FILE]);
}

#[test]
fn a_second_run_writes_nothing() {
    let t = tempdir();
    write(&settings(t.path(), OLD), b"{\"a\":1}");
    preflight(Some(t.path()), NEW, &[OLD], now());
    let new_before = snapshot(&settings(t.path(), NEW));
    assert_eq!(migrate(t.path(), NEW, &[OLD]).unwrap(), Migration::DestinationExists);
    let p = preflight(Some(t.path()), NEW, &[OLD], now());
    assert!(p.store_allowed);
    assert_unchanged(&settings(t.path(), NEW), &new_before);
    assert_eq!(listing(&t.path().join(NEW)), vec![SETTINGS_FILE]);
}

#[test]
fn a_new_folder_that_is_not_writable_fails_and_changes_nothing() {
    let t = tempdir();
    let old = settings(t.path(), OLD);
    write(&old, b"{\"a\":1}");
    let before = snapshot(&old);
    let new_dir = t.path().join(NEW);
    fs::create_dir_all(&new_dir).unwrap();
    chmod(&new_dir, 0o500);
    let p = preflight(Some(t.path()), NEW, &[OLD], now());
    chmod(&new_dir, 0o700);
    assert!(!p.store_allowed);
    assert_eq!(p.notice.as_deref(), Some(MIGRATION_FAILED));
    assert_unchanged(&old, &before);
    assert!(listing(&new_dir).is_empty());
}

#[test]
fn an_unreadable_old_file_fails_and_the_next_start_retries() {
    let t = tempdir();
    let old = settings(t.path(), OLD);
    write(&old, b"{\"a\":1}");
    chmod(&old, 0o000);
    let p = preflight(Some(t.path()), NEW, &[OLD], now());
    assert!(!p.store_allowed);
    assert_eq!(p.notice.as_deref(), Some(MIGRATION_FAILED));
    assert!(!settings(t.path(), NEW).exists());
    assert!(listing(&t.path().join(NEW)).is_empty());
    chmod(&old, 0o600);
    let p = preflight(Some(t.path()), NEW, &[OLD], now());
    assert!(p.store_allowed);
    assert_eq!(fs::read(settings(t.path(), NEW)).unwrap(), b"{\"a\":1}");
}

#[test]
fn a_metadata_error_other_than_not_found_is_a_failure() {
    let t = tempdir();
    fs::write(t.path().join(OLD), b"a file, not a folder").unwrap();
    assert!(migrate(t.path(), NEW, &[OLD]).is_err());
    let p = preflight(Some(t.path()), NEW, &[OLD], now());
    assert!(!p.store_allowed);
    assert!(!t.path().join(NEW).exists());

    let t = tempdir();
    fs::write(t.path().join(NEW), b"a file, not a folder").unwrap();
    assert!(migrate(t.path(), NEW, &[OLD]).is_err());
    assert!(!preflight(Some(t.path()), NEW, &[OLD], now()).store_allowed);
}

#[test]
fn an_old_folder_or_a_broken_symlink_is_skipped() {
    let t = tempdir();
    fs::create_dir_all(settings(t.path(), "dir.old")).unwrap();
    fs::create_dir_all(t.path().join("link.old")).unwrap();
    symlink(t.path().join("missing"), settings(t.path(), "link.old")).unwrap();
    assert_eq!(
        migrate(t.path(), NEW, &["dir.old", "link.old"]).unwrap(),
        Migration::NothingToCopy
    );
    assert!(!t.path().join(NEW).exists());
}

#[test]
fn the_same_identifier_is_never_its_own_source() {
    let t = tempdir();
    write(&settings(t.path(), OLD), b"{\"a\":1}");
    assert_eq!(migrate(t.path(), OLD, &[OLD]).unwrap(), Migration::DestinationExists);
    let t = tempdir();
    assert_eq!(migrate(t.path(), OLD, &[OLD]).unwrap(), Migration::NothingToCopy);
}

#[test]
fn the_guard_keeps_a_valid_object() {
    let t = tempdir();
    write(&settings(t.path(), NEW), br#"{"recentRepositories":["/r"]}"#);
    let p = preflight(Some(t.path()), NEW, &[], now());
    assert!(p.store_allowed);
    assert_eq!(p.damaged_copy, None);
    assert_eq!(listing(&t.path().join(NEW)), vec![SETTINGS_FILE]);
}

#[test]
fn the_guard_copies_a_damaged_file() {
    for bytes in [&b"{"[..], b"[]", b"\"x\"", b""] {
        let t = tempdir();
        let path = settings(t.path(), NEW);
        write(&path, bytes);
        let p = preflight(Some(t.path()), NEW, &[], now());
        assert!(p.store_allowed, "{bytes:?}");
        let copy = p.damaged_copy.clone().expect("a copy");
        assert_eq!(copy, t.path().join(NEW).join("settings.damaged-20251206-054640.json"));
        assert_eq!(fs::read(&copy).unwrap(), bytes);
        assert_eq!(fs::read(&path).unwrap(), bytes);
        assert_eq!(
            p.notice,
            Some(format!(
                "Saved settings could not be read. A copy is in {}.",
                copy.display()
            ))
        );
    }
}

#[test]
fn a_second_damaged_start_in_the_same_second_gets_a_counter() {
    let t = tempdir();
    write(&settings(t.path(), NEW), b"{");
    let first = preflight(Some(t.path()), NEW, &[], now()).damaged_copy.unwrap();
    let first_bytes = fs::read(&first).unwrap();
    let second = preflight(Some(t.path()), NEW, &[], now()).damaged_copy.unwrap();
    assert_ne!(first, second);
    assert!(second.to_string_lossy().ends_with("-054640-1.json"));
    assert_eq!(fs::read(&first).unwrap(), first_bytes);
}

#[test]
fn the_guard_fails_when_the_copy_cannot_be_made() {
    let t = tempdir();
    let path = settings(t.path(), NEW);
    write(&path, b"{ damaged");
    let dir = t.path().join(NEW);
    chmod(&dir, 0o500);
    let p = preflight(Some(t.path()), NEW, &[], now());
    chmod(&dir, 0o700);
    assert!(!p.store_allowed);
    assert_eq!(p.notice.as_deref(), Some(GUARD_FAILED));
    assert_eq!(fs::read(&path).unwrap(), b"{ damaged");
    assert_eq!(listing(&dir), vec![SETTINGS_FILE]);
}

#[test]
fn the_guard_fails_when_the_file_cannot_be_read() {
    let t = tempdir();
    let path = settings(t.path(), NEW);
    write(&path, b"{}");
    chmod(&path, 0o000);
    let p = preflight(Some(t.path()), NEW, &[], now());
    chmod(&path, 0o600);
    assert!(!p.store_allowed);
    assert_eq!(p.notice.as_deref(), Some(GUARD_FAILED));
}

#[test]
fn a_migrated_damaged_file_is_copied_by_the_guard() {
    let t = tempdir();
    write(&settings(t.path(), OLD), b"not json");
    let p = preflight(Some(t.path()), NEW, &[OLD], now());
    assert!(p.store_allowed);
    assert_eq!(fs::read(settings(t.path(), NEW)).unwrap(), b"not json");
    assert_eq!(fs::read(p.damaged_copy.unwrap()).unwrap(), b"not json");
    assert_eq!(fs::read(settings(t.path(), OLD)).unwrap(), b"not json");
}

#[test]
fn no_base_folder_is_a_failure() {
    let p = preflight(None, NEW, &[OLD], now());
    assert!(!p.store_allowed);
    assert_eq!(p.notice.as_deref(), Some(NO_FOLDER));
}

#[test]
fn dev_runs_with_gitview_open_skip_the_preflight() {
    assert!(skip_preflight(true, Some("/r")));
    assert!(!skip_preflight(true, None));
    assert!(!skip_preflight(true, Some("")));
    assert!(!skip_preflight(false, Some("/r")));
}

#[test]
fn utc_stamps() {
    assert_eq!(utc_stamp(at(0)), "19700101-000000");
    assert_eq!(utc_stamp(at(951_782_400)), "20000229-000000");
    assert_eq!(utc_stamp(at(1_765_000_000)), "20251206-054640");
    assert_eq!(utc_stamp(at(4_102_444_799)), "20991231-235959");
}

#[test]
fn the_support_folder_is_the_home_library_folder() {
    let dir = support_dir().expect("a home folder");
    assert!(dir.ends_with("Library/Application Support"));
    assert!(passwd_home().is_some());
}

#[test]
fn an_absolute_store_path_replaces_the_plugin_base() {
    let mut base = PathBuf::from("/Users/x/Library/Application Support/id");
    base.push("/abs/settings.json");
    assert_eq!(base, PathBuf::from("/abs/settings.json"));
}
