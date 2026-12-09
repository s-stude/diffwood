// The settings preflight (docs/plans/completed/m6-desktop.md, Design → Settings file). It runs before the
// Tauri Builder: the store plugin ignores load errors and saves every loaded store at exit, so a
// damaged or not yet migrated file must be handled before the page can load the store.

use std::fs::{self, File, OpenOptions};
use std::io::{self, ErrorKind, Read, Write};
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};

pub const SETTINGS_FILE: &str = "settings.json";
pub const OLD_IDENTIFIERS: &[&str] = &["dev.gitview.app"];

pub const NO_FOLDER: &str = "The settings folder could not be found. Changes will not be saved in this session.";
pub const MIGRATION_FAILED: &str =
    "Saved settings could not be moved to the new app folder. Changes will not be saved in this session.";
pub const GUARD_FAILED: &str =
    "Saved settings could not be read or backed up. Changes will not be saved in this session.";

#[derive(Debug, Clone, PartialEq, Eq, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Preflight {
    pub store_allowed: bool,
    pub store_path: PathBuf,
    pub notice: Option<String>,
    pub damaged_copy: Option<PathBuf>,
}

impl Preflight {
    fn failed(store_path: PathBuf, notice: &str) -> Self {
        Preflight {
            store_allowed: false,
            store_path,
            notice: Some(notice.to_string()),
            damaged_copy: None,
        }
    }
}

#[derive(Debug, PartialEq, Eq)]
pub enum Migration {
    DestinationExists,
    Copied(PathBuf),
    NothingToCopy,
}

// `<data dir>` of the `dirs` crate on macOS (what Tauri's `app_data_dir` joins the identifier to):
// `$HOME/Library/Application Support`, with the passwd home when HOME is missing or empty.
pub fn support_dir() -> Option<PathBuf> {
    home_dir().map(|h| h.join("Library/Application Support"))
}

pub fn home_dir() -> Option<PathBuf> {
    std::env::var_os("HOME")
        .filter(|h| !h.is_empty())
        .map(PathBuf::from)
        .or_else(passwd_home)
}

fn passwd_home() -> Option<PathBuf> {
    use std::ffi::CStr;
    use std::os::unix::ffi::OsStrExt;
    let mut buf = vec![0 as libc::c_char; 4096];
    let mut pwd: libc::passwd = unsafe { std::mem::zeroed() };
    let mut result: *mut libc::passwd = std::ptr::null_mut();
    let rc = unsafe { libc::getpwuid_r(libc::getuid(), &mut pwd, buf.as_mut_ptr(), buf.len(), &mut result) };
    if rc != 0 || result.is_null() || pwd.pw_dir.is_null() {
        return None;
    }
    let dir = unsafe { CStr::from_ptr(pwd.pw_dir) };
    (!dir.to_bytes().is_empty()).then(|| PathBuf::from(std::ffi::OsStr::from_bytes(dir.to_bytes())))
}

// Debug and dev-options builds: GITVIEW_OPEN means a check on a fixture that never loads settings.
pub fn skip_preflight(dev_options: bool, gitview_open: Option<&str>) -> bool {
    dev_options && gitview_open.is_some_and(|p| !p.is_empty())
}

pub fn preflight(base: Option<&Path>, identifier: &str, old_identifiers: &[&str], now: SystemTime) -> Preflight {
    let Some(base) = base else {
        log("no settings folder (no home directory)");
        return Preflight::failed(PathBuf::new(), NO_FOLDER);
    };
    let dir = base.join(identifier);
    let store_path = dir.join(SETTINGS_FILE);
    match migrate(base, identifier, old_identifiers) {
        Ok(Migration::DestinationExists) => {
            if old_identifiers.iter().any(|o| *o != identifier) {
                log(&format!(
                    "migration: destination exists, kept: {}",
                    store_path.display()
                ));
            }
        }
        Ok(Migration::Copied(from)) => {
            log(&format!(
                "migration: copied {} to {}",
                from.display(),
                store_path.display()
            ));
        }
        Ok(Migration::NothingToCopy) => {}
        Err(e) => {
            log(&format!("migration failed for {}: {e}", store_path.display()));
            return Preflight::failed(store_path, MIGRATION_FAILED);
        }
    }
    match guard(&dir, now) {
        Ok(None) => Preflight {
            store_allowed: true,
            store_path,
            notice: None,
            damaged_copy: None,
        },
        Ok(Some(copy)) => {
            log(&format!("damaged settings file copied to {}", copy.display()));
            Preflight {
                store_allowed: true,
                notice: Some(format!(
                    "Saved settings could not be read. A copy is in {}.",
                    copy.display()
                )),
                store_path,
                damaged_copy: Some(copy),
            }
        }
        Err(e) => {
            log(&format!("settings guard failed for {}: {e}", store_path.display()));
            Preflight::failed(store_path, GUARD_FAILED)
        }
    }
}

fn log(line: &str) {
    eprintln!("[settings] {line}");
}

// NotFound means "no entry"; every other error is a failure.
fn entry_exists(path: &Path) -> io::Result<bool> {
    match fs::symlink_metadata(path) {
        Ok(_) => Ok(true),
        Err(e) if e.kind() == ErrorKind::NotFound => Ok(false),
        Err(e) => Err(e),
    }
}

// Copy only: the old directory and file are opened read-only and never changed.
pub fn migrate(base: &Path, identifier: &str, old_identifiers: &[&str]) -> io::Result<Migration> {
    let dir = base.join(identifier);
    let new = dir.join(SETTINGS_FILE);
    if entry_exists(&new)? {
        return Ok(Migration::DestinationExists);
    }
    for old_id in old_identifiers.iter().filter(|o| **o != identifier) {
        let old = base.join(old_id).join(SETTINGS_FILE);
        let meta = match fs::metadata(&old) {
            Ok(m) => m,
            Err(e) if e.kind() == ErrorKind::NotFound => continue,
            Err(e) => return Err(e),
        };
        if !meta.is_file() {
            continue;
        }
        let mut bytes = Vec::new();
        File::open(&old)?.read_to_end(&mut bytes)?;
        fs::create_dir_all(&dir)?;
        let tmp = dir.join(format!("{SETTINGS_FILE}.migrating"));
        let written = write_synced(&tmp, &bytes, false).and_then(|()| fs::rename(&tmp, &new));
        if let Err(e) = written {
            let _ = fs::remove_file(&tmp);
            return Err(e);
        }
        return Ok(Migration::Copied(old));
    }
    Ok(Migration::NothingToCopy)
}

fn write_synced(path: &Path, bytes: &[u8], create_new: bool) -> io::Result<()> {
    let mut options = OpenOptions::new();
    options.write(true);
    if create_new {
        options.create_new(true);
    } else {
        options.create(true).truncate(true);
    }
    let mut file = options.open(path)?;
    file.write_all(bytes)?;
    file.sync_all()
}

// Some(copy) when the file exists and is not a JSON object.
pub fn guard(dir: &Path, now: SystemTime) -> io::Result<Option<PathBuf>> {
    let path = dir.join(SETTINGS_FILE);
    let bytes = match fs::read(&path) {
        Ok(b) => b,
        Err(e) if e.kind() == ErrorKind::NotFound => return Ok(None),
        Err(e) => return Err(e),
    };
    if matches!(
        serde_json::from_slice::<serde_json::Value>(&bytes),
        Ok(serde_json::Value::Object(_))
    ) {
        return Ok(None);
    }
    let stamp = utc_stamp(now);
    for n in 0..1000 {
        let name = if n == 0 {
            format!("settings.damaged-{stamp}.json")
        } else {
            format!("settings.damaged-{stamp}-{n}.json")
        };
        let copy = dir.join(name);
        match write_synced(&copy, &bytes, true) {
            Ok(()) => {
                if fs::read(&copy)? != bytes {
                    return Err(io::Error::other("the copy differs from the damaged file"));
                }
                return Ok(Some(copy));
            }
            Err(e) if e.kind() == ErrorKind::AlreadyExists => continue,
            Err(e) => return Err(e),
        }
    }
    Err(io::Error::other("no free name for the damaged-file copy"))
}

// yyyyMMdd-HHmmss in UTC.
pub fn utc_stamp(now: SystemTime) -> String {
    let secs = now.duration_since(UNIX_EPOCH).map(|d| d.as_secs()).unwrap_or(0);
    let days = (secs / 86_400) as i64;
    let rem = secs % 86_400;
    let (y, m, d) = civil_from_days(days);
    format!(
        "{y:04}{m:02}{d:02}-{:02}{:02}{:02}",
        rem / 3600,
        rem % 3600 / 60,
        rem % 60
    )
}

// Howard Hinnant's days-to-civil algorithm.
fn civil_from_days(z: i64) -> (i64, u32, u32) {
    let z = z + 719_468;
    let era = z.div_euclid(146_097);
    let doe = z.rem_euclid(146_097);
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let y = yoe + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = (doy - (153 * mp + 2) / 5 + 1) as u32;
    let m = if mp < 10 { mp + 3 } else { mp - 9 } as u32;
    (if m <= 2 { y + 1 } else { y }, m, d)
}

#[cfg(test)]
#[path = "settings_file_tests.rs"]
mod tests;
