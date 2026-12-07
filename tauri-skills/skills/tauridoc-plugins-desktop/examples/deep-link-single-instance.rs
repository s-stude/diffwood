// Source: plugin/deep-linking.md
// Requires in src-tauri/Cargo.toml:
// [target."cfg(any(target_os = \"macos\", windows, target_os = \"linux\"))".dependencies]
// tauri-plugin-single-instance = { version = "2.0.0", features = ["deep-link"] }
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let mut builder = tauri::Builder::default();
    #[cfg(desktop)]
    {
        builder = builder.plugin(tauri_plugin_single_instance::init(|_app, argv, _cwd| {
          println!("a new app instance was opened with {argv:?} and the deep link event was already triggered");
          // when defining deep link schemes at runtime, you must also check `argv` here
        }));
    }

    builder = builder.plugin(tauri_plugin_deep_link::init());
}
