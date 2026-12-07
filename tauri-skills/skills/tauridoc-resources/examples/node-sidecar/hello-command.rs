// Source: learn/sidecar-nodejs.md. Register in invoke_handler; call with invoke("hello", { cmd: 'hello', message })
use tauri_plugin_shell::ShellExt;


#[tauri::command]
async fn hello(app: tauri::AppHandle, cmd: String, message: String) -> String {
    let sidecar_command = app
        .shell()
        .sidecar("my-sidecar")
        .unwrap()
        .arg(cmd)
        .arg(message);
    let output = sidecar_command.output().await.unwrap();
    String::from_utf8(output.stdout).unwrap()
}
