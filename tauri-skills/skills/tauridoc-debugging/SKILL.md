---
name: tauridoc-debugging
description: Debug Tauri v2 apps - Rust core process and webview frontend. Use whenever a Tauri app crashes, shows a blank or white window, flickers, or you need logs, a stack trace or breakpoints. Covers RUST_BACKTRACE=1 tauri dev, println in the Rust console, cfg(dev), cfg(debug_assertions), tauri::is_dev(), opening the WebView inspector (Inspect Element, Ctrl+Shift+i, Cmd+Option+i), WebviewWindow open_devtools / close_devtools, tauri build --debug, the devtools Cargo feature for production (private API on macOS, App Store rejection), CrabNebula DevTools (tauri-plugin-devtools), debugging with LLDB/GDB in VS Code (vscode-lldb launch.json, cppvsdbg on Windows, preLaunchTask for beforeDevCommand, --no-default-features), JetBrains RustRover/CLion/IntelliJ, Neovim nvim-dap with codelldb, and Linux WebKitGTK/NVIDIA graphics issues (AcceleratedSurfaceDMABuf error, Wayland Error 71, WEBKIT_DISABLE_DMABUF_RENDERER, WEBKIT_DISABLE_COMPOSITING_MODE, slow WebGL).
---

# Tauri v2 debugging

A Tauri app has two halves to debug: the Rust **core process** (errors go to the terminal that ran `tauri dev`, and it can be stepped through with LLDB/GDB) and the **webview** frontend (inspected with the platform's web inspector: WebKitGTK WebInspector on Linux, Safari's inspector on macOS, Microsoft Edge DevTools on Windows). On top of that, CrabNebula DevTools gives a live view of logs, spans, commands and events, and Linux has its own class of WebKitGTK rendering bugs.

## Related skills

- tauridoc-setup — `tauri dev`, dev server config, project structure
- tauridoc-cli — `tauri build`, `tauri info`, CLI env vars
- tauridoc-config — `build.beforeDevCommand` / `beforeBuildCommand` and other `tauri.conf.json` keys
- tauridoc-window-ui — `WebviewWindow` and window APIs
- tauridoc-plugins-system — the `log` plugin for structured logging
- tauridoc-testing — automated tests, IPC mocking, WebDriver
- tauridoc-distribute — App Store rules that matter for the `devtools` feature

## Quick triage

1. **Rust side crashed or errored** — read the terminal running `tauri dev`. Get a full stack trace:

   ```shell
   RUST_BACKTRACE=1 tauri dev
   ```

   Windows (PowerShell):

   ```powershell
   $env:RUST_BACKTRACE=1
   tauri dev
   ```

2. **Frontend misbehaves** — right-click the webview and choose `Inspect Element`, or press `Ctrl + Shift + i` (Linux/Windows) / `Command + Option + i` (macOS).
3. **Need the inspector in a built app** — build a debug bundle; it has the console enabled and lands in `src-tauri/target/debug/bundle`:

   ```sh
   npm run tauri build -- --debug
   ```

   (`yarn tauri build --debug`, `pnpm tauri build --debug`, `cargo tauri build --debug`, ...). Run the binary at `src-tauri/target/(release|debug)/[app name]` from a terminal to see Rust errors and `println!` output; double-clicking it closes the console on errors.
4. **Need breakpoints in Rust** — set up an IDE debugger (below).
5. **Linux: blank/white window, flicker, crash on resize** — see Linux graphics below.

## Development-only code

Guard debug statements so they never ship. `cfg(dev)` / `tauri::is_dev()` means "started with `tauri dev`"; `cfg(debug_assertions)` is true for both `tauri dev` and `tauri build --debug`. Full snippet: [examples/dev-only-code.rs](examples/dev-only-code.rs).

## Webview inspector

Open/close it from Rust with `WebviewWindow::open_devtools` and `WebviewWindow::close_devtools` ([examples/open-devtools.rs](examples/open-devtools.rs)):

```rust
tauri::Builder::default()
  .setup(|app| {
    #[cfg(debug_assertions)] // only include this code on debug builds
    {
      let window = app.get_webview_window("main").unwrap();
      window.open_devtools();
      window.close_devtools();
    }
    Ok(())
  });
```

By default the inspector exists only in dev and debug builds. To enable it in **release** builds, turn on the `devtools` Cargo feature in `src-tauri/Cargo.toml`:

```toml
[dependencies]
tauri = { version = "...", features = ["...", "devtools"] }
```

Warning: the devtools API is private on macOS; using it gets the app rejected from the App Store.

## CrabNebula DevTools

Free tool that instruments the app and shows logs (including dependencies' logs), spans, command calls with payloads/responses, events, embedded assets and the Tauri config in a web UI in real time.

```sh
cargo add tauri-plugin-devtools@2.0.0
```

Initialize it as early as possible in `main`, and only for debug builds — see [examples/crabnebula-devtools.rs](examples/crabnebula-devtools.rs). When it works, a DevTools message is printed in the terminal on start.

## Debugging the core process in an IDE

All IDE setups share one important fact: they run `cargo build` directly and bypass the Tauri CLI, so:

- `beforeDevCommand` / `beforeBuildCommand` do **not** run. Start your dev server yourself or wire it as a pre-launch task.
- For dev builds pass `--no-default-features`; that is what makes Tauri load from the dev server instead of embedded assets (the CLI normally passes it).

**VS Code + vscode-lldb (all platforms)**: install the `vscode-lldb` extension, add `.vscode/launch.json` and `.vscode/tasks.json` from [examples/vscode-lldb/launch.json](examples/vscode-lldb/launch.json) and [examples/vscode-lldb/tasks.json](examples/vscode-lldb/tasks.json), change the `yarn dev` / `yarn build` tasks to your `beforeDevCommand` / `beforeBuildCommand`, set breakpoints and press `F5`.

**VS Code + Visual Studio Windows Debugger (Windows only)**: faster than LLDB and better at Rust enums. Needs the C/C++ extension. Use `"type": "cppvsdbg"` pointing at `src-tauri/target/debug/<app>.exe`: [examples/vscode-cppvsdbg/launch.json](examples/vscode-cppvsdbg/launch.json). To build before launch, group a cargo `build:debug` task and `ui:dev` into a `dev` task and use it as `preLaunchTask`: [examples/vscode-cppvsdbg/tasks.json](examples/vscode-cppvsdbg/tasks.json).

**JetBrains RustRover / CLion / IntelliJ**: if there is no top-level `Cargo.toml`, attach `src-tauri/Cargo.toml` via View | Tool Windows | Cargo, or add a workspace in the root:

```toml
[workspace]
members = ["src-tauri"]
```

Create a **Cargo** Run/Debug configuration with `--no-default-features`, plus a second configuration (npm, or Shell Script for `trunk`) that runs the command from `beforeDevCommand` in `tauri.conf.json`. Start the dev server first, then click Debug.

**Neovim**: install `nvim-dap`, `nvim-dap-ui` (needs `nvim-nio`) and download the `codelldb` binary. The config prompts for the binary under `target/debug/` on each launch: [examples/neovim/init.lua](examples/neovim/init.lua). Use `overseer.nvim` with a VS Code style `.vscode/tasks.json` to run the dev server (trunk example: [examples/neovim/tasks.json](examples/neovim/tasks.json)).

## Linux graphics issues (WebKitGTK, mostly NVIDIA)

Symptoms: blank/white window, flicker while resizing, silent crash on resize, `AcceleratedSurfaceDMABuf was unable to construct a complete framebuffer`, `Gdk-Message: Error 71 (Protocol error) dispatching to Wayland display.` Cause is usually the WebKitGTK DMABUF renderer vs the NVIDIA driver (tauri-apps/tauri#9394).

Try in order (earlier ones keep hardware acceleration):

1. Enable kernel mode setting: `nvidia_drm.modeset=1` (often needed for drivers older than 545).
2. `__NV_DISABLE_EXPLICIT_SYNC=1` — often fixes Wayland `Error 71` without a perf cost.
3. `WEBKIT_DISABLE_DMABUF_RENDERER=1` — fixes the DMABUF error and `Error 71`, loses the faster path.
4. `WEBKIT_DISABLE_COMPOSITING_MODE=1` — last resort for the silent crash on resize; disables accelerated compositing.

Test them as shell env vars, or set one in `main()` before the webview is created ([examples/linux-webkit-nvidia-workaround.rs](examples/linux-webkit-nvidia-workaround.rs)). Ship an unconditional override only after verifying the app is affected — it slows everyone down.

Silent slowness: WebGL2 context creation succeeds even on a software rasterizer, and WebKitGTK reports `Apple GPU` via `WEBGL_debug_renderer_info` on every Linux machine, so you cannot detect it. For WebGL-heavy views (terminals, editors, maps, charts) provide a non-WebGL fallback on Linux and a user setting to switch.

## Reference map

| File | Read when |
| --- | --- |
| [references/develop/debug.md](references/develop/debug.md) | Dev-only code (`cfg(dev)`, `debug_assertions`), Rust console and `RUST_BACKTRACE`, webview inspector shortcuts, `open_devtools`, `tauri build --debug` per package manager, `devtools` feature |
| [references/develop/debug/crabnebula-devtools.md](references/develop/debug/crabnebula-devtools.md) | Setting up CrabNebula DevTools (`tauri-plugin-devtools`) |
| [references/develop/debug/linux-graphics.md](references/develop/debug/linux-graphics.md) | Blank window / flicker / DMABUF / Wayland Error 71 on Linux, NVIDIA workarounds, WebGL slow paths |
| [references/develop/debug/vscode.md](references/develop/debug/vscode.md) | VS Code with vscode-lldb or the Visual Studio Windows Debugger (`cppvsdbg`), `launch.json` / `tasks.json` |
| [references/develop/debug/rustrover.md](references/develop/debug/rustrover.md) | RustRover / IntelliJ / CLion run configurations, attaching `src-tauri/Cargo.toml` |
| [references/develop/debug/neovim.md](references/develop/debug/neovim.md) | Neovim `nvim-dap` + `codelldb`, `nvim-dap-ui`, overseer tasks, key bindings |

## Examples

- [examples/dev-only-code.rs](examples/dev-only-code.rs) — `cfg(dev)`, `tauri::is_dev()`, `cfg(debug_assertions)` patterns
- [examples/open-devtools.rs](examples/open-devtools.rs) — open/close the inspector from `setup` in debug builds
- [examples/crabnebula-devtools.rs](examples/crabnebula-devtools.rs) — register `tauri_plugin_devtools` for debug builds only
- [examples/linux-webkit-nvidia-workaround.rs](examples/linux-webkit-nvidia-workaround.rs) — set `WEBKIT_DISABLE_DMABUF_RENDERER` on Linux in `main`
- [examples/vscode-lldb/launch.json](examples/vscode-lldb/launch.json) — dev and production LLDB launch configs
- [examples/vscode-lldb/tasks.json](examples/vscode-lldb/tasks.json) — `ui:dev` / `ui:build` tasks standing in for `beforeDevCommand` / `beforeBuildCommand`
- [examples/vscode-cppvsdbg/launch.json](examples/vscode-cppvsdbg/launch.json) — Windows `cppvsdbg` launch config
- [examples/vscode-cppvsdbg/tasks.json](examples/vscode-cppvsdbg/tasks.json) — grouped cargo build + dev server `dev` task
- [examples/neovim/init.lua](examples/neovim/init.lua) — nvim-dap, dap-ui, breakpoint signs, key bindings
- [examples/neovim/tasks.json](examples/neovim/tasks.json) — overseer/VS Code task running `trunk serve`
