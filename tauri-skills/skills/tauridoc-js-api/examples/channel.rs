// Rust side of channel.ts - from references/reference/javascript/api/namespacecore.md
#[tauri::command]
async fn download(url: String, on_event: tauri::ipc::Channel<String>) -> tauri::Result<()> {
  on_event.send("started".to_string())?;
  on_event.send("finished".to_string())?;
  Ok(())
}
