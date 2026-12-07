// Source: develop/resources.md (bundle.resources = ["lang/*"], reads lang/de.json)
tauri::Builder::default()
  .setup(|app| {
    // The path specified must follow the same syntax as defined in
    // `tauri.conf.json > bundle > resources`
    let resource_path = app.path().resolve("lang/de.json", BaseDirectory::Resource)?;


    let json = std::fs::read_to_string(&resource_path).unwrap();
    // Or when dealing with Android, use the file system plugin instead
    // let json = app.fs().read_to_string(&resource_path);


    let lang_de: serde_json::Value = serde_json::from_str(json).unwrap();


    // This will print 'Guten Tag!' to the terminal
    println!("{}", lang_de.get("hello").unwrap());


    Ok(())
  })

#[tauri::command]
fn hello(handle: tauri::AppHandle) -> String {
    let resource_path = handle.path().resolve("lang/de.json", BaseDirectory::Resource)?;


    let json = std::fs::read_to_string(&resource_path).unwrap();
    // Or when dealing with Android, use the file system plugin instead
    // let json = handle.fs().read_to_string(&resource_path);


    let lang_de: serde_json::Value = serde_json::from_str(json).unwrap();


    lang_de.get("hello").unwrap()
}
