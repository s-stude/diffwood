use std::path::PathBuf;
use std::sync::{Arc, Mutex};

use tauri::State;

use crate::error::{AppError, AppResult, ErrorCode};
use crate::git::Git;
use crate::git::details::{CommitDetails, Details};
use crate::git::history::{CommitPage, History, HistorySession, SessionId};
use crate::git::locate::{LocateEnv, locate};
use crate::git::refs::{self, Ref};
use crate::git::repo::{self, RepositoryInfo};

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

pub type DetailsState = Arc<Details>;

#[tauri::command]
#[allow(clippy::too_many_arguments)]
pub async fn get_commit_details(
    state: State<'_, GitState>,
    details: State<'_, DetailsState>,
    epoch: u64,
    seq: u64,
    root: String,
    oid: String,
    parent: Option<String>,
) -> AppResult<CommitDetails> {
    let state = state.inner().clone();
    let details = details.inner().clone();
    blocking(move || {
        details.get(
            &state.get()?,
            SessionId { epoch, seq },
            &PathBuf::from(root),
            &oid,
            parent.as_deref(),
        )
    })
    .await
}

#[tauri::command]
pub async fn close_details(details: State<'_, DetailsState>, epoch: u64, seq: u64) -> AppResult<()> {
    let details = details.inner().clone();
    blocking(move || details.close(SessionId { epoch, seq })).await
}

// The debug start options also work in a release build made with `--features dev-options`
// (measurements only; off by default).
const DEV_OPTIONS: bool = cfg!(any(debug_assertions, feature = "dev-options"));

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
// Returns "end", "sweep", "step[:N]", "step-closed[:N]", "details" or nothing.
#[tauri::command]
pub fn dev_autoscroll() -> Option<String> {
    if !DEV_OPTIONS {
        return None;
    }
    let v = std::env::var("GITVIEW_AUTOSCROLL").ok()?;
    match v.as_str() {
        "1" => Some("end".into()),
        "sweep" | "step" | "step-closed" | "details" => Some(v),
        _ => v
            .strip_prefix("step:")
            .or_else(|| v.strip_prefix("step-closed:"))
            .filter(|n| n.parse::<u32>().is_ok())
            .map(|_| v.clone()),
    }
}

#[tauri::command]
pub fn dev_log(line: String) {
    if DEV_OPTIONS {
        eprintln!("[gitview-dev] {line}");
    }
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
pub fn dev_window_size() -> Option<(f64, f64)> {
    if !DEV_OPTIONS {
        return None;
    }
    let v = std::env::var("GITVIEW_WINDOW").ok()?;
    let (w, h) = v.split_once('x')?;
    Some((w.parse().ok()?, h.parse().ok()?))
}
