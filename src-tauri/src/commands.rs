use std::path::PathBuf;
use std::sync::{Arc, Mutex};

use tauri::State;

use crate::error::{AppError, AppResult, ErrorCode};
use crate::git::Git;
use crate::git::details::{CommitDetails, Details, RangeArg};
use crate::git::file_diff::{FileDiff, FileDiffs, PathArg};
use crate::git::history::{CommitPage, History, HistorySession, SessionId};
use crate::git::locate::{LocateEnv, locate};
use crate::git::refs::{self, Ref};
use crate::git::repo::{self, RepositoryInfo};
use crate::git::slot::{Shutdown, shutdown_all};
use crate::settings_file::{self, Preflight};

// The located Git. Only a success is cached, so installing Git while the app runs works on the next open.
#[derive(Default, Clone)]
pub struct GitState(Arc<Mutex<Option<Git>>>);

impl GitState {
    fn get(&self) -> AppResult<Git> {
        let mut slot = self.0.lock().unwrap_or_else(|p| p.into_inner());
        if let Some(git) = slot.as_ref() {
            return Ok(git.clone());
        }
        let git = locate(&LocateEnv::from_system())?;
        *slot = Some(git.clone());
        Ok(git)
    }
}

async fn blocking<T: Send + 'static>(f: impl FnOnce() -> AppResult<T> + Send + 'static) -> AppResult<T> {
    tauri::async_runtime::spawn_blocking(f).await.map_err(|e| {
        AppError::new(ErrorCode::GitFailed, "Internal error while running Git.").with_detail(e.to_string())
    })?
}

#[tauri::command]
pub async fn open_repository(state: State<'_, GitState>, path: String) -> AppResult<RepositoryInfo> {
    let state = state.inner().clone();
    blocking(move || {
        let git = state.get()?;
        repo::open_repository(&git, &PathBuf::from(path))
    })
    .await
}

#[tauri::command]
pub async fn get_repository_info(state: State<'_, GitState>, root: String) -> AppResult<RepositoryInfo> {
    let state = state.inner().clone();
    blocking(move || repo::get_repository_info(&state.get()?, &PathBuf::from(root))).await
}

#[tauri::command]
pub async fn get_branches(state: State<'_, GitState>, root: String) -> AppResult<Vec<Ref>> {
    let state = state.inner().clone();
    blocking(move || refs::get_branches(&state.get()?, &PathBuf::from(root))).await
}

pub type HistoryState = Arc<History>;

#[tauri::command]
pub fn history_epoch(history: State<'_, HistoryState>) -> u64 {
    history.epoch()
}

#[tauri::command]
pub async fn start_history(
    state: State<'_, GitState>,
    history: State<'_, HistoryState>,
    epoch: u64,
    seq: u64,
    root: String,
    rev: String,
) -> AppResult<HistorySession> {
    let state = state.inner().clone();
    let history = history.inner().clone();
    blocking(move || history.start(&state.get()?, SessionId { epoch, seq }, &PathBuf::from(root), &rev)).await
}

#[tauri::command]
pub async fn get_commits(
    history: State<'_, HistoryState>,
    session: SessionId,
    cursor: usize,
    limit: usize,
) -> AppResult<CommitPage> {
    let history = history.inner().clone();
    blocking(move || history.page(session, cursor, limit)).await
}

#[tauri::command]
pub async fn close_history(history: State<'_, HistoryState>, epoch: u64, seq: u64) -> AppResult<()> {
    let history = history.inner().clone();
    blocking(move || history.close(SessionId { epoch, seq })).await
}

// Two details slots: the drawer and the commit tab read their details without cancelling each
// other (docs/plans/completed/m5a-diff.md, Request slots).
#[derive(Default)]
pub struct DetailsSlots {
    drawer: Details,
    tab: Details,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, serde::Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum DetailsSlot {
    Drawer,
    Tab,
}

impl DetailsSlots {
    pub fn get(&self, slot: DetailsSlot) -> &Details {
        match slot {
            DetailsSlot::Drawer => &self.drawer,
            DetailsSlot::Tab => &self.tab,
        }
    }
}

pub type DetailsState = Arc<DetailsSlots>;
pub type FileDiffsState = Arc<FileDiffs>;

#[tauri::command]
#[allow(clippy::too_many_arguments)]
pub async fn get_commit_details(
    state: State<'_, GitState>,
    details: State<'_, DetailsState>,
    slot: DetailsSlot,
    epoch: u64,
    seq: u64,
    root: String,
    oid: String,
    parent: Option<String>,
    range: Option<RangeArg>,
) -> AppResult<CommitDetails> {
    let state = state.inner().clone();
    let details = details.inner().clone();
    blocking(move || {
        details.get(slot).get_with(
            &state.get()?,
            SessionId { epoch, seq },
            &PathBuf::from(root),
            &oid,
            parent.as_deref(),
            range.as_ref(),
        )
    })
    .await
}

#[tauri::command]
pub async fn close_details(details: State<'_, DetailsState>, slot: DetailsSlot, epoch: u64, seq: u64) -> AppResult<()> {
    let details = details.inner().clone();
    blocking(move || details.get(slot).close(SessionId { epoch, seq })).await
}

#[tauri::command]
#[allow(clippy::too_many_arguments)]
pub async fn get_file_diff(
    state: State<'_, GitState>,
    diffs: State<'_, FileDiffsState>,
    epoch: u64,
    seq: u64,
    root: String,
    oid: String,
    parent: Option<String>,
    path: PathArg,
    old_path: Option<PathArg>,
    range: Option<bool>,
) -> AppResult<FileDiff> {
    let state = state.inner().clone();
    let diffs = diffs.inner().clone();
    blocking(move || {
        diffs.get_with(
            &state.get()?,
            SessionId { epoch, seq },
            &PathBuf::from(root),
            &oid,
            parent.as_deref(),
            &path,
            old_path.as_ref(),
            range.unwrap_or(false),
        )
    })
    .await
}

#[tauri::command]
pub async fn close_file_diff(diffs: State<'_, FileDiffsState>, epoch: u64, seq: u64) -> AppResult<()> {
    let diffs = diffs.inner().clone();
    blocking(move || diffs.close(SessionId { epoch, seq })).await
}

// App exit: all four slots are cancelled first, then they share one 1 s deadline.
pub fn shutdown(history: &History, details: &DetailsSlots, diffs: &FileDiffs) {
    let parts: [&dyn Shutdown; 4] = [history, &details.drawer, &details.tab, diffs];
    shutdown_all(&parts);
}

pub struct SettingsState(pub Preflight);

pub const NOTICES_FILE: &str = "THIRD-PARTY-NOTICES.txt";

// The bundled third-party notices (Contents/Resources/THIRD-PARTY-NOTICES.txt), for the Help panel.
#[tauri::command]
pub async fn third_party_notices<R: tauri::Runtime>(app: tauri::AppHandle<R>) -> AppResult<String> {
    use tauri::Manager;
    let dir = app.path().resource_dir().map_err(|e| {
        AppError::new(ErrorCode::GitFailed, "The notices file could not be found.").with_detail(e.to_string())
    })?;
    blocking(move || read_notices(&dir)).await
}

pub fn read_notices(dir: &std::path::Path) -> AppResult<String> {
    std::fs::read_to_string(dir.join(NOTICES_FILE)).map_err(|e| {
        AppError::new(ErrorCode::GitFailed, "The notices file could not be read.").with_detail(e.to_string())
    })
}

#[tauri::command]
pub fn settings_status(state: State<'_, SettingsState>) -> Preflight {
    state.0.clone()
}

// Runs before the Builder (settings_file.rs). Dev options: GITVIEW_OPEN skips it (the page loads no
// settings then), and GITVIEW_SETTINGS_BASE=<dir> replaces the Application Support folder.
pub fn settings_preflight(identifier: &str) -> Preflight {
    let open = std::env::var("GITVIEW_OPEN").ok();
    if settings_file::skip_preflight(DEV_OPTIONS, open.as_deref()) {
        return Preflight {
            store_allowed: false,
            store_path: PathBuf::new(),
            notice: None,
            damaged_copy: None,
        };
    }
    let base = dev_settings_base().or_else(settings_file::support_dir);
    settings_file::preflight(
        base.as_deref(),
        identifier,
        settings_file::OLD_IDENTIFIERS,
        std::time::SystemTime::now(),
    )
}

fn dev_settings_base() -> Option<PathBuf> {
    if !DEV_OPTIONS {
        return None;
    }
    let v = std::env::var_os("GITVIEW_SETTINGS_BASE").filter(|v| !v.is_empty())?;
    let p = PathBuf::from(v);
    if p.is_absolute() {
        Some(p)
    } else {
        std::env::current_dir().ok().map(|d| d.join(p))
    }
}

// Dev options only: GITVIEW_PREFLIGHT_ONLY=1 runs the preflight, logs it and exits before the
// Builder, so no store is loaded and nothing is saved at exit (M6 Task 5 migration check).
pub fn dev_preflight_only() -> bool {
    DEV_OPTIONS && std::env::var("GITVIEW_PREFLIGHT_ONLY").is_ok_and(|v| v == "1")
}

pub fn describe_settings_paths<R: tauri::Runtime>(app: &tauri::App<R>) -> String {
    use tauri::Manager;
    let preflight = &app.state::<SettingsState>().0;
    let tauri_dir = app
        .path()
        .app_data_dir()
        .map(|d| d.display().to_string())
        .unwrap_or_default();
    let ours = settings_file::support_dir()
        .map(|d| d.join(&app.config().identifier).display().to_string())
        .unwrap_or_default();
    format!(
        "settings: store {} (allowed {}); preflight folder {}; tauri app data {}; same {}",
        preflight.store_path.display(),
        preflight.store_allowed,
        ours,
        tauri_dir,
        !ours.is_empty() && ours == tauri_dir
    )
}

// The debug start options also work in a release build made with `--features dev-options`
// (measurements only; off by default).
pub const DEV_OPTIONS: bool = cfg!(any(debug_assertions, feature = "dev-options"));

// Debug builds only: GITVIEW_OPEN=<path> opens that repository at start, without settings.
#[tauri::command]
pub fn dev_open_path() -> Option<String> {
    if DEV_OPTIONS {
        std::env::var("GITVIEW_OPEN").ok().filter(|p| !p.is_empty())
    } else {
        None
    }
}

// Debug builds only: GITVIEW_AUTOSCROLL=1 makes the commit table scroll to the end by itself
// and report timings through dev_log (manual performance checks without input automation);
// GITVIEW_AUTOSCROLL=sweep then also scrolls the loaded list from top to bottom and reports
// frame times. GITVIEW_AUTOSCROLL=step[:N] opens the drawer, then moves the commit selection
// N times (300) at 33 ms; step-closed[:N] starts the moves with the drawer closed;
// GITVIEW_AUTOSCROLL=details selects each of the first 10 commits and times its drawer.
// GITVIEW_AUTOSCROLL=tab:N[:F][:back|:close|:step] opens row N in the commit tab and selects file F (M5a);
// diffs:N[:K][:slow][:pause] moves the file selection of the commit tab (M5a measurements).
// tabs:R1,R2,R3[:F][:L][:close] and tabs-max:R open several commit tabs; parent:N[:P] switches
// the parent of a merge; limit:N:F times a file near the line limit (M5b).
// range:A:B[:open] selects rows A to B as a range and can open its tab (multi-commit-diff).
// Returns "end", "sweep", "step[:N]", "step-closed[:N]", "details", "tab:…" or nothing.
#[tauri::command]
pub fn dev_autoscroll() -> Option<String> {
    if !DEV_OPTIONS {
        return None;
    }
    let v = std::env::var("GITVIEW_AUTOSCROLL").ok()?;
    match v.as_str() {
        "1" => Some("end".into()),
        "sweep" | "step" | "step-closed" | "details" => Some(v),
        _ if is_tab_mode(&v)
            || is_diffs_mode(&v)
            || is_tabs_mode(&v)
            || is_parent_mode(&v)
            || is_limit_mode(&v)
            || is_range_mode(&v)
            || is_menu_mode(&v) =>
        {
            Some(v)
        }
        _ => v
            .strip_prefix("step:")
            .or_else(|| v.strip_prefix("step-closed:"))
            .filter(|n| n.parse::<u32>().is_ok())
            .map(|_| v.clone()),
    }
}

fn is_tab_mode(v: &str) -> bool {
    let Some(rest) = v.strip_prefix("tab:") else {
        return false;
    };
    let rest = rest
        .strip_suffix(":back")
        .or_else(|| rest.strip_suffix(":close"))
        .or_else(|| rest.strip_suffix(":step"))
        .unwrap_or(rest);
    let parts: Vec<&str> = rest.split(':').collect();
    (1..=2).contains(&parts.len()) && parts.iter().all(|p| p.parse::<u32>().is_ok())
}

// tabs:R1,R2,R3[:F][:L][:close] (M5b: tab switches, the close-tab event) and tabs-max:R.
fn is_tabs_mode(v: &str) -> bool {
    let num = |p: &str| p.parse::<u32>().is_ok();
    if let Some(r) = v.strip_prefix("tabs-max:") {
        return num(r);
    }
    let Some(rest) = v.strip_prefix("tabs:") else {
        return false;
    };
    let rest = rest.strip_suffix(":close").unwrap_or(rest);
    let parts: Vec<&str> = rest.split(':').collect();
    let rows: Vec<&str> = parts[0].split(',').collect();
    parts.len() <= 3 && !rows.is_empty() && rows.iter().all(|p| num(p)) && parts[1..].iter().all(|p| num(p))
}

// range:A:B[:open] (multi-commit-diff): select rows A to B as a range; `:open` opens its tab.
fn is_range_mode(v: &str) -> bool {
    let Some(rest) = v.strip_prefix("range:") else {
        return false;
    };
    let rest = rest.strip_suffix(":open").unwrap_or(rest);
    let parts: Vec<&str> = rest.split(':').collect();
    parts.len() == 2 && parts.iter().all(|p| p.parse::<u32>().is_ok())
}

// menu:<event> (M6): send the event of a menu item from Rust after the start.
fn is_menu_mode(v: &str) -> bool {
    v.strip_prefix("menu:")
        .is_some_and(|e| crate::menu::PAGE_EVENTS.contains(&e))
}

// limit:N:F (M5b): open row N and file F, log the state and the time.
fn is_limit_mode(v: &str) -> bool {
    let Some(rest) = v.strip_prefix("limit:") else {
        return false;
    };
    let parts: Vec<&str> = rest.split(':').collect();
    parts.len() == 2 && parts.iter().all(|p| p.parse::<u32>().is_ok())
}

// parent:N[:P] (M5b): open row N (a merge), then compare with parent P + 1.
fn is_parent_mode(v: &str) -> bool {
    let Some(rest) = v.strip_prefix("parent:") else {
        return false;
    };
    let parts: Vec<&str> = rest.split(':').collect();
    (1..=2).contains(&parts.len()) && parts.iter().all(|p| p.parse::<u32>().is_ok())
}

fn is_diffs_mode(v: &str) -> bool {
    let Some(rest) = v.strip_prefix("diffs:") else {
        return false;
    };
    let rest = rest.strip_suffix(":pause").unwrap_or(rest);
    let rest = rest.strip_suffix(":slow").unwrap_or(rest);
    let parts: Vec<&str> = rest.split(':').collect();
    (1..=2).contains(&parts.len()) && parts.iter().all(|p| p.parse::<u32>().is_ok())
}

// Dev options only: GITVIEW_PREFS=set|log (M6 Task 2): the page changes and saves some preferences,
// or only logs the loaded ones, then calls dev_exit (a normal exit: the store plugin's exit save runs).
#[tauri::command]
pub fn dev_prefs_mode() -> Option<String> {
    if !DEV_OPTIONS {
        return None;
    }
    std::env::var("GITVIEW_PREFS").ok().filter(|v| v == "set" || v == "log")
}

#[tauri::command]
pub fn dev_exit<R: tauri::Runtime>(app: tauri::AppHandle<R>) {
    if DEV_OPTIONS {
        app.exit(0);
    }
}

#[tauri::command]
pub fn dev_log(line: String) {
    if DEV_OPTIONS {
        eprintln!("[gitview-dev] {line}");
    }
}

// Debug builds only: GITVIEW_KEYLOG=1 logs the keys the commit view sees (M5b, ⌥↑ ⌥↓ routing).
#[tauri::command]
pub fn dev_keylog() -> bool {
    DEV_OPTIONS && std::env::var("GITVIEW_KEYLOG").is_ok_and(|v| v == "1")
}

// Debug builds only: GITVIEW_DEV_REFRESH=<seconds> refreshes the history on a timer, so the
// refresh path can be checked in the app without key input.
#[tauri::command]
pub fn dev_refresh_seconds() -> u32 {
    if DEV_OPTIONS {
        std::env::var("GITVIEW_DEV_REFRESH")
            .ok()
            .and_then(|v| v.parse().ok())
            .unwrap_or(0)
    } else {
        0
    }
}

// Debug builds only: GITVIEW_WINDOW=<width>x<height> sets the window size at start (logical
// pixels; the window minimum still applies), for layout checks at a given width.
#[derive(Debug, PartialEq)]
pub struct WindowPlace {
    pub width: f64,
    pub height: f64,
    pub at: Option<(f64, f64)>,
}

// GITVIEW_WINDOW=WxH[@X,Y]: window size, and position in logical points (M5b Safari heap check).
pub fn dev_window_size() -> Option<WindowPlace> {
    if !DEV_OPTIONS {
        return None;
    }
    parse_window(&std::env::var("GITVIEW_WINDOW").ok()?)
}

fn parse_window(v: &str) -> Option<WindowPlace> {
    let (size, at) = match v.split_once('@') {
        Some((size, at)) => {
            let (x, y) = at.split_once(',')?;
            (size, Some((x.parse().ok()?, y.parse().ok()?)))
        }
        None => (v, None),
    };
    let (w, h) = size.split_once('x')?;
    Some(WindowPlace {
        width: w.parse().ok()?,
        height: h.parse().ok()?,
        at,
    })
}

#[cfg(test)]
mod tests {
    use super::{
        WindowPlace, is_diffs_mode, is_limit_mode, is_parent_mode, is_range_mode, is_tab_mode, is_tabs_mode,
        parse_window,
    };

    #[test]
    fn window_places() {
        let place = |width, height, at| Some(WindowPlace { width, height, at });
        assert_eq!(parse_window("1280x800"), place(1280.0, 800.0, None));
        assert_eq!(parse_window("960x640@552,30"), place(960.0, 640.0, Some((552.0, 30.0))));
        for bad in ["1280", "x800", "960x640@552", "960x640@a,1", "960x640@"] {
            assert_eq!(parse_window(bad), None, "{bad}");
        }
    }

    #[test]
    fn notices_are_read_from_the_resource_folder() {
        let t = crate::test_support::tempdir();
        assert!(super::read_notices(t.path()).is_err());
        std::fs::write(t.path().join(super::NOTICES_FILE), "THIRD-PARTY NOTICES").unwrap();
        assert_eq!(super::read_notices(t.path()).unwrap(), "THIRD-PARTY NOTICES");
    }

    #[test]
    fn menu_modes() {
        for ok in [
            "menu:open-repository",
            "menu:refresh",
            "menu:show-shortcuts",
            "menu:close-tab",
        ] {
            assert!(super::is_menu_mode(ok), "{ok}");
        }
        for bad in ["menu", "menu:", "menu:close-window", "menu:quit"] {
            assert!(!super::is_menu_mode(bad), "{bad}");
        }
    }

    #[test]
    fn limit_modes() {
        assert!(is_limit_mode("limit:0:1"));
        for bad in ["limit", "limit:0", "limit:0:x", "limit:0:1:2"] {
            assert!(!is_limit_mode(bad), "{bad}");
        }
    }

    #[test]
    fn parent_modes() {
        for ok in ["range:1:5", "range:5:1:open"] {
            assert!(is_range_mode(ok), "{ok}");
        }
        for bad in ["range", "range:1", "range:1:x", "range:1:2:3", "range:1:2:close"] {
            assert!(!is_range_mode(bad), "{bad}");
        }
        for ok in ["parent:0", "parent:0:1"] {
            assert!(is_parent_mode(ok), "{ok}");
        }
        for bad in ["parent", "parent:", "parent:x", "parent:0:1:2"] {
            assert!(!is_parent_mode(bad), "{bad}");
        }
    }

    #[test]
    fn tabs_modes() {
        for ok in [
            "tabs:0,1,2",
            "tabs:0,1,2:0:200",
            "tabs:0,1,2:0:200:close",
            "tabs:3:1",
            "tabs-max:21",
        ] {
            assert!(is_tabs_mode(ok), "{ok}");
        }
        for bad in [
            "tabs",
            "tabs:",
            "tabs:0,,1",
            "tabs:a",
            "tabs:0:1:2:3",
            "tabs-max:",
            "tabs-max:x",
            "tabs:0:close:1",
        ] {
            assert!(!is_tabs_mode(bad), "{bad}");
        }
    }

    #[test]
    fn tab_modes() {
        for ok in [
            "tab:0",
            "tab:3:2",
            "tab:0:0:back",
            "tab:5:back",
            "tab:1:4:close",
            "tab:0:1:step",
        ] {
            assert!(is_tab_mode(ok), "{ok}");
        }
        for bad in ["tab", "tab:", "tab:x", "tab:1:2:3", "tab:1:back:2", "tab:-1"] {
            assert!(!is_tab_mode(bad), "{bad}");
        }
    }

    #[test]
    fn diffs_modes() {
        for ok in [
            "diffs:0",
            "diffs:0:100",
            "diffs:1:200:slow",
            "diffs:2:slow",
            "diffs:0:200:slow:pause",
            "diffs:0:pause",
        ] {
            assert!(is_diffs_mode(ok), "{ok}");
        }
        for bad in [
            "diffs",
            "diffs:x",
            "diffs:1:2:3",
            "diffs:1:slow:2",
            "diffs:1:pause:slow",
            "diffs:1:2:pause:pause",
        ] {
            assert!(!is_diffs_mode(bad), "{bad}");
        }
    }
}
