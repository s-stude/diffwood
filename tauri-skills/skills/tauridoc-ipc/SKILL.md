---
name: tauridoc-ipc
description: Tauri v2 inter-process communication between the frontend and Rust, from the official docs. Use whenever code defines or calls a Tauri command (#[tauri::command], tauri::generate_handler!, invoke_handler, invoke from @tauri-apps/api/core, window.__TAURI__.core.invoke), passes arguments (camelCase vs rename_all snake_case), returns data, errors or ArrayBuffers (tauri::ipc::Response, thiserror, serde::Serialize), writes async commands, uses tauri::ipc::Channel or tauri::ipc::Request, emits or listens to events (Emitter emit, emit_to, emit_filter, Listener listen, listen_any, once, unlisten, event.emit, emitTo, EventTarget), evaluates JavaScript from Rust (WebviewWindow eval), shares managed state (app.manage, tauri::State, Mutex, Manager state), or configures the brownfield or isolation pattern (__TAURI_ISOLATION_HOOK__). Also for errors like __cmd__ defined multiple times, state not managed panics, or listeners not firing.
---

# Tauri IPC: commands, events, channels, state

Tauri uses asynchronous message passing between the WebView (frontend) and the Core (Rust) process. There are two primitives. **Commands** are an FFI-like, type-checked request/response API: the frontend calls `invoke` (like `fetch`), a Rust `#[tauri::command]` runs, and its JSON-serialized result resolves the promise. **Events** are fire-and-forget, one-way JSON messages that both sides can emit. For ordered, high-throughput streaming use **Channels**; to run script in the page use `eval`. The Core can reject any message, and access to these APIs is governed by capabilities and permissions. Rust-side state is shared through `manage` and `tauri::State`.

## Related skills

- tauridoc-js-api: full reference for `@tauri-apps/api/core` (`invoke`, `Channel`, `Resource`) and `@tauri-apps/api/event`.
- tauridoc-security: capabilities/permissions that gate commands and events (core event permissions, `removeUnusedCommands` ACL).
- tauridoc-architecture: Core vs WebView process model.
- tauridoc-window-ui: `WebviewWindow` / multiwindow labels used as event targets.
- tauridoc-testing: mocking IPC (`mockIPC`) in frontend tests.
- tauridoc-plugin-development: commands inside plugins.
- tauridoc-config: `app.withGlobalTauri`, `app.security.pattern`.

## Choosing a mechanism

| Need | Use |
| --- | --- |
| Frontend calls Rust and gets a typed result or error | Command + `invoke` |
| Large binary return value | Return `tauri::ipc::Response` (skips JSON) |
| Stream progress / chunks in order, fast | `tauri::ipc::Channel<T>` argument + JS `Channel` |
| Broadcast small notifications, multi-producer multi-consumer | Events (`emit`, `emit_to`, `emit_filter`, `listen`) |
| Run arbitrary JS in a webview | `webview.eval(...)` |
| Share Rust data across commands and windows | `manage` + `tauri::State` |
| Validate/modify every frontend IPC message in JS | Isolation pattern |

Events are not type safe, always async, cannot return values, carry JSON only, and are not suitable for large or low-latency data (they evaluate JS under the hood).

## Commands quick start

Read [references/develop/calling-rust.md](references/develop/calling-rust.md) for every variant.

```rust
#[tauri::command]
fn my_custom_command(invoke_message: String) {
  println!("I was invoked from JavaScript, with this message: {}", invoke_message);
}
```

```rust
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .invoke_handler(tauri::generate_handler![cmd_a, cmd_b])
    .run(tauri::generate_context!())
    .expect("error while running tauri application");
}
```

```javascript
import { invoke } from '@tauri-apps/api/core';
invoke('my_custom_command', { invokeMessage: 'Hello!' });
```

Rules and gotchas:

- Command names must be unique across the whole app, even across modules (the `commands::` module prefix is ignored in the invoked name).
- Commands in `lib.rs` must **not** be `pub` (error `__cmd__command_name is defined multiple times`); commands in a separate module (e.g. `src-tauri/src/commands.rs`) **must** be `pub` and are registered as `commands::my_custom_command`.
- Call `invoke_handler` once; only the last call is used. Put all commands in one `generate_handler![...]`.
- Argument keys are camelCase in JS; use `#[tauri::command(rename_all = "snake_case")]` to accept snake_case. Arguments implement `serde::Deserialize`; return values (including errors) implement `serde::Serialize`.
- Without the npm package, use `window.__TAURI__.core.invoke` and set `app.withGlobalTauri` to true.
- Return `Result<T, E>` to reject the JS promise. Std/external error types are not `Serialize`: use `map_err(|err| err.to_string())` or a `thiserror` enum with a manual `impl serde::Serialize` (see [examples/command-error-kind.rs](examples/command-error-kind.rs)).
- Commands without `async` run on the main thread unless declared `#[tauri::command(async)]`; async commands run via `async_runtime::spawn` and are preferred for heavy work.
- Async commands cannot take borrowed args like `&str` or `State<'_, T>` directly: switch to owned types (`String`) or return a `Result` (e.g. `Result<String, ()>`). Async commands using `State` must return `Result`.
- Injectable parameters: `tauri::WebviewWindow`, `tauri::AppHandle`, `tauri::State<'_, T>`, `tauri::ipc::Request` (raw body via `InvokeBody::Raw` plus headers), `tauri::ipc::Channel<T>`. For non-default runtimes (e.g. mock runtime) make the command generic over `R: Runtime`.
- Raw request from JS: `invoke('upload', new Uint8Array([...]), { headers: { Authorization: 'apikey' } })`.
- Rust (WASM) frontends need two differently named `invoke` bindings (with and without args) because Rust has no optional args.

## Events

Rust side ([references/develop/calling-frontend.md](references/develop/calling-frontend.md)): `AppHandle` and `WebviewWindow` implement `Emitter` and `Listener`.

```rust
use tauri::{AppHandle, Emitter};

#[tauri::command]
fn download(app: AppHandle, url: String) {
  app.emit("download-started", &url).unwrap();
  for progress in [1, 15, 50, 80, 100] {
    app.emit("download-progress", progress).unwrap();
  }
  app.emit("download-finished", &url).unwrap();
}
```

- `emit` is global (all listeners); `emit_to("label", ...)` targets one webview; `emit_filter` takes a closure over `EventTarget`. Payloads must be `Serialize + Clone`.
- Webview-specific events do **not** reach global listeners; use `listen_any` in Rust or `{ target: { kind: 'Any' } }` in JS for a catch-all.
- Rust listeners: `app.listen("name", |event| ...)` returns an id for `app.unlisten(id)`; `app.once(...)` fires once; parse `event.payload()` with `serde_json`.

Frontend side (`@tauri-apps/api/event` and `getCurrentWebviewWindow()` from `@tauri-apps/api/webviewWindow`): `emit`, `emitTo`, `listen`, `once`.

```js
import { listen } from '@tauri-apps/api/event';

const unlisten = await listen('download-started', (event) => {});
unlisten();
```

Pitfalls from the docs:

- `listen` returns a Promise; calling the result before awaiting it does not unregister anything. Await it, or in cleanup use `unlisten.then((fn) => fn())`.
- Always unlisten when a component unmounts. Page reload/navigation clears listeners, SPA routing does not.
- Register listeners that touch the DOM after mount (`useEffect`, `onMounted`, `$effect`), not during setup.
- Async listeners can process rapid events out of order; use Channels for ordered data.
- Access to the events API is controlled by the core event permissions.

## Channels

```rust
#[tauri::command]
async fn load_image(path: std::path::PathBuf, reader: tauri::ipc::Channel<&[u8]>) {
```

Create `new Channel<T>()` from `@tauri-apps/api/core`, set `onmessage`, and pass it as an invoke argument (`onEvent` in JS maps to `on_event` in Rust). Channels are fast and ordered and are used internally for download progress, child process output and WebSocket messages. Full pair: [examples/channel-download.rs](examples/channel-download.rs) and [examples/channel-download.ts](examples/channel-download.ts).

## Evaluating JavaScript

```rust
use tauri::Manager;

tauri::Builder::default()
  .setup(|app| {
    let webview = app.get_webview_window("main").unwrap();
    webview.eval("console.log('hello from Rust')")?;
    Ok(())
  })
```

For scripts built from Rust values the docs recommend the `serialize-to-javascript` crate.

## Managed state

Read [references/develop/state-management.md](references/develop/state-management.md).

- Register with `app.manage(value)` in `setup` or `Builder::manage`; read with `State<'_, T>` in commands or `app_handle.state::<T>()` anywhere a `Manager` is available (threads, `on_window_event`).
- Wrap mutable state in `std::sync::Mutex` (interior mutability). No `Arc` needed; Tauri does that. Prefer the std `Mutex`; use Tokio's async mutex only when holding the guard across `.await` (e.g. IO resources), accessed with `.lock().await`.
- Move a cheap-to-clone `AppHandle` into threads instead of `State` when lifetimes get in the way.
- A wrong `State` type (e.g. `State<'_, AppState>` when `Mutex<AppState>` was managed) panics at runtime, not compile time. A type alias such as `type AppState = Mutex<AppStateInner>;` prevents it; do not wrap the alias in `Mutex` again.

## IPC patterns: brownfield and isolation

- Brownfield ([references/concept/inter-process-communication/brownfield.md](references/concept/inter-process-communication/brownfield.md)) is the default; explicitly `"app": { "security": { "pattern": { "use": "brownfield" } } }`, no options.
- Isolation ([references/concept/inter-process-communication/isolation.md](references/concept/inter-process-communication/isolation.md)) injects a sandboxed `<iframe>` app whose `window.__TAURI_ISOLATION_HOOK__` sees and may modify every IPC message; messages are then AES-GCM encrypted with a per-run key via SubtleCrypto before reaching Core. Recommended whenever possible, to defend against supply-chain (development) threats; validate paths, headers, event payloads there.
- Isolation gotchas: keep the isolation app tiny with minimal deps and build steps; scripts are inlined at build time because sandboxed iframes on Windows fail to load external files, so ES modules do not work (plain `<script src="index.js">` does); headless WebDriver CI may need an entropy service such as `haveged`; small encryption overhead.

## Reference map

| File | Read it when |
| --- | --- |
| [references/concept/inter-process-communication.md](references/concept/inter-process-communication.md) | Conceptual overview: message passing, events vs commands, JSON-RPC-like serialization |
| [references/concept/inter-process-communication/brownfield.md](references/concept/inter-process-communication/brownfield.md) | Default pattern config |
| [references/concept/inter-process-communication/isolation.md](references/concept/inter-process-communication/isolation.md) | Isolation pattern rationale, message flow, limitations, setup |
| [references/develop/calling-rust.md](references/develop/calling-rust.md) | Commands (args, returns, errors, async, channels, WebviewWindow/AppHandle/State/Request injection, multiple commands, WASM), frontend event emit/listen and framework cleanup. 1000 lines: `grep -n '^##' references/develop/calling-rust.md` |
| [references/develop/calling-frontend.md](references/develop/calling-frontend.md) | Rust `emit`/`emit_to`/`emit_filter`, payload structs, listening on both sides, Channels, `eval`. ~560 lines: `grep -n '^##' references/develop/calling-frontend.md` |
| [references/develop/state-management.md](references/develop/state-management.md) | `manage`, `State`, Mutex, async mutex, `Manager::state`, type mismatch panics |

## Examples

- [examples/command-complete.rs](examples/command-complete.rs): async command using `WebviewWindow`, args, `State`, `Result`, registered with `manage` and `generate_handler!`.
- [examples/command-complete.js](examples/command-complete.js): invoking it from the frontend.
- [examples/command-error-kind.rs](examples/command-error-kind.rs): `thiserror` error enum serialized as `{ kind, message }`.
- [examples/raw-request-upload.rs](examples/raw-request-upload.rs): raw body and header access via `tauri::ipc::Request`.
- [examples/channel-download.rs](examples/channel-download.rs) / [examples/channel-download.ts](examples/channel-download.ts): streaming typed events through a Channel.
- [examples/emit-events.rs](examples/emit-events.rs): `emit` with struct payloads, `emit_to`, `emit_filter`.
- [examples/listen-react.tsx](examples/listen-react.tsx): React listener with unmount cleanup (Vue and Svelte versions are in the references).
- [examples/state-mutex.rs](examples/state-mutex.rs): `Mutex` state managed in `setup` and mutated in a command.
- [examples/isolation/index.html](examples/isolation/index.html), [examples/isolation/index.js](examples/isolation/index.js), [examples/isolation/tauri.conf.json](examples/isolation/tauri.conf.json): minimal isolation application and its config.
