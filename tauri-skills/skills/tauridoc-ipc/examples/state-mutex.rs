// Managed mutable state read and written from a command - from references/develop/state-management.md
use std::sync::Mutex;

use tauri::{Builder, Manager, State};

#[derive(Default)]
struct AppState {
  counter: u32,
}

#[tauri::command]
fn increase_counter(state: State<'_, Mutex<AppState>>) -> u32 {
  let mut state = state.lock().unwrap();
  state.counter += 1;
  state.counter
}

fn main() {
  Builder::default()
    .setup(|app| {
      app.manage(Mutex::new(AppState::default()));
      Ok(())
    })
    .invoke_handler(tauri::generate_handler![increase_counter])
    .run(tauri::generate_context!())
    .unwrap();
}
