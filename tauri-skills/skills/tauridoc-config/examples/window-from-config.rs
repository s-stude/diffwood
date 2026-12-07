// Source: reference/config.md (app > windows). Pair with a window entry that has "create": false:
// { "app": { "windows": [ { "create": false, "width": 800, "height": 600 } ] } }
tauri::Builder::default()
  .setup(|app| {
    tauri::WebviewWindowBuilder::from_config(app.handle(), &app.config().app.windows[0])?.build()?;
    Ok(())
  });
