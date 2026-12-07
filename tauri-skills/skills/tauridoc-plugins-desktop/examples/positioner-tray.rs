// Source: plugin/positioner.md
// Requires in src-tauri/Cargo.toml:
// tauri-plugin-positioner = { version = "2.0.0", features = ["tray-icon"] }
pub fn run() {
  tauri::Builder::default()
    // This is required to get tray-relative positions to work
    .setup(|app| {
        #[cfg(desktop)]
        {
          app.handle().plugin(tauri_plugin_positioner::init());
            tauri::tray::TrayIconBuilder::new()
              .on_tray_icon_event(|tray_handle, event| {
                tauri_plugin_positioner::on_tray_event(tray_handle.app_handle(), &event);
              })
              .build(app)?;
        }
      Ok(())
    })
    .run(tauri::generate_context!())
    .expect("error while running tauri application");
}
