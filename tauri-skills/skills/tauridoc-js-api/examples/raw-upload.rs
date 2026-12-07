// Raw (octet-stream) invoke payload; frontend: await invoke('upload', new Uint8Array([1, 2, 3]));
// From references/reference/javascript/api/namespacecore.md (InvokeArgs)
#[tauri::command]
fn upload(request: tauri::ipc::Request<'_>) -> Result<(), String> {
  let tauri::ipc::InvokeBody::Raw(bytes) = request.body() else {
    return Err("expected a raw body".into());
  };
  println!("got {} bytes", bytes.len());
  Ok(())
}
