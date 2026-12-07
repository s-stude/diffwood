mod commands;
mod error;
mod git;
#[cfg(test)]
mod test_support;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_store::Builder::new().build())
        .plugin(tauri_plugin_dialog::init())
        .manage(commands::GitState::default())
        .invoke_handler(tauri::generate_handler![
            commands::open_repository,
            commands::get_repository_info,
            commands::get_branches
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
