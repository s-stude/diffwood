mod commands;
mod error;
mod git;
#[cfg(test)]
mod test_support;

use tauri::{Manager, RunEvent};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_store::Builder::new().build())
        .plugin(tauri_plugin_dialog::init())
        .manage(commands::GitState::default())
        .manage(commands::HistoryState::default())
        .invoke_handler(tauri::generate_handler![
            commands::open_repository,
            commands::get_repository_info,
            commands::get_branches,
            commands::history_epoch,
            commands::start_history,
            commands::get_commits,
            commands::close_history,
            commands::dev_open_path,
            commands::dev_autoscroll,
            commands::dev_log,
            commands::dev_refresh_seconds
        ])
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(|app, event| {
            if let RunEvent::Exit = event {
                app.state::<commands::HistoryState>().shutdown();
            }
        });
}
