mod commands;
mod error;
mod git;
mod menu;
mod settings_file;
#[cfg(test)]
mod test_support;

use tauri::{Manager, RunEvent};

// The product name shown to the user: the menu, About and messages. A test compares it with
// `productName` in tauri.conf.json. The Cargo package and the executable stay `gitview`.
pub const PRODUCT_NAME: &str = "Diffwood";

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let context = tauri::generate_context!();
    let preflight = commands::settings_preflight(&context.config().identifier);
    if commands::dev_preflight_only() {
        commands::dev_log(format!("settings preflight: {preflight:?}"));
        return;
    }
    tauri::Builder::default()
        .plugin(tauri_plugin_store::Builder::new().build())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_clipboard_manager::init())
        .manage(commands::GitState::default())
        .manage(commands::HistoryState::default())
        .manage(commands::DetailsState::default())
        .manage(commands::FileDiffsState::default())
        .manage(commands::SettingsState(preflight))
        .menu(menu::build)
        .on_menu_event(menu::on_event)
        .setup(|app| {
            if commands::DEV_OPTIONS
                && let Some(menu) = app.menu()
            {
                commands::dev_log(menu::describe(&menu));
            }
            if commands::DEV_OPTIONS {
                commands::dev_log(commands::describe_settings_paths(app));
            }
            if let (Some(place), Some(window)) = (commands::dev_window_size(), app.get_webview_window("main")) {
                window.set_size(tauri::LogicalSize::new(place.width, place.height))?;
                if let Some((x, y)) = place.at {
                    window.set_position(tauri::LogicalPosition::new(x, y))?;
                }
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::open_repository,
            commands::get_repository_info,
            commands::get_branches,
            commands::history_epoch,
            commands::start_history,
            commands::get_commits,
            commands::close_history,
            commands::get_commit_details,
            commands::close_details,
            commands::get_file_diff,
            commands::close_file_diff,
            commands::settings_status,
            commands::third_party_notices,
            commands::dev_open_path,
            commands::dev_autoscroll,
            commands::dev_log,
            commands::dev_refresh_seconds,
            commands::dev_keylog,
            commands::dev_prefs_mode,
            commands::dev_exit,
            menu::dev_close_tab,
            menu::dev_menu_event
        ])
        .build(context)
        .expect("error while building tauri application")
        .run(|app, event| {
            if let RunEvent::Exit = event {
                commands::shutdown(
                    &app.state::<commands::HistoryState>(),
                    &app.state::<commands::DetailsState>(),
                    &app.state::<commands::FileDiffsState>(),
                );
            }
        });
}

#[cfg(test)]
mod product_tests {
    #[test]
    fn product_name_is_the_config_product_name() {
        let conf: serde_json::Value = serde_json::from_str(include_str!("../tauri.conf.json")).unwrap();
        assert_eq!(conf["productName"], super::PRODUCT_NAME);
        assert_eq!(conf["app"]["windows"][0]["title"], super::PRODUCT_NAME);
        assert_eq!(conf["version"], env!("CARGO_PKG_VERSION"));
    }
}
