# Positioner

Source: https://v2.tauri.app/plugin/positioner/

[GitHub](https://github.com/tauri-apps/plugins-workspace/tree/v2/plugins/positioner)[npm](https://www.npmx.dev/package/@tauri-apps/plugin-positioner)[crates.io](https://crates.io/crates/tauri-plugin-positioner)

API Reference:[JavaScript API Reference](https://v2.tauri.app/reference/javascript/positioner/)[](https://docs.rs/tauri-plugin-positioner)

Position your windows at well-known locations.

This plugin is a port of [electron-positioner](https://github.com/jenslind/electron-positioner) for Tauri.

## Supported Platforms

_This plugin requires a Rust version of at least **1.77.2**_

| Platform | Level | Notes |
| --- | --- | --- |
| windows | Full support |  |
| linux | Full support |  |
| macos | Full support |  |
| android | No support |  |
| ios | No support |  |

## Setup

Install the positioner plugin to get started.

> **Note**
> 
> If you only intend on moving the window from Rust code, you only need the dependency in `src-tauri/Cargo.toml`, and can remove the plugin registration from `lib.rs` if you choose to setup automatically.

**Automatic**

Use your project’s package manager to add the dependency:

**npm**

**yarn**

**pnpm**

**deno**

**bun**

**cargo**

**Manual**

```sh
npm run tauri add positioner
```

**npm**

```sh
yarn run tauri add positioner
```

**yarn**

```sh
pnpm tauri add positioner
```

**pnpm**

```sh
deno task tauri add positioner
```

**deno**

```sh
bun tauri add positioner
```

**bun**

```sh
cargo tauri add positioner
```

**cargo**

1.  Run the following command in the `src-tauri` folder to add the plugin to the project’s dependencies in `Cargo.toml`:
    
    ```sh
    cargo add tauri-plugin-positioner --target 'cfg(any(target_os = "macos", windows, target_os = "linux"))'
    ```
    
2.  Modify `lib.rs` to initialize the plugin:
    
    _src-tauri/src/lib.rs_
    
    ```rust
    #[cfg_attr(mobile, tauri::mobile_entry_point)]
    pub fn run() {
        tauri::Builder::default()
            .setup(|app| {
                #[cfg(desktop)]
                app.handle().plugin(tauri_plugin_positioner::init());
                Ok(())
            })
            .run(tauri::generate_context!())
            .expect("error while running tauri application");
    }
    ```
    
3.  Install the JavaScript Guest bindings using your preferred JavaScript package manager:
    
    **npm**
    
    **yarn**
    
    **pnpm**
    
    **deno**
    
    **bun**
    

**npm**

```sh
npm install @tauri-apps/plugin-positioner
```

**yarn**

```sh
yarn add @tauri-apps/plugin-positioner
```

**pnpm**

```sh
pnpm add @tauri-apps/plugin-positioner
```

**deno**

```sh
deno add npm:@tauri-apps/plugin-positioner
```

**bun**

```sh
bun add @tauri-apps/plugin-positioner
```

Additional setup is required to get tray-relative positions to work.

1.  Add `tray-icon` feature to your `Cargo.toml` file:
    
    _src-tauri/Cargo.toml_
    
    ```toml
    [dependencies]
    tauri-plugin-positioner = { version = "2.0.0", features = ["tray-icon"] }
    ```
    
2.  Setup `on_tray_event` for positioner plugin:
    
    _src-tauri/src/lib.rs_
    
    ```rust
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
    ```
    

## Usage

The plugin’s APIs are available through the JavaScript guest bindings:

```javascript
import { moveWindow, Position } from '@tauri-apps/plugin-positioner';
// when using `"withGlobalTauri": true`, you may use
// const { moveWindow, Position } = window.__TAURI__.positioner;


moveWindow(Position.TopRight);
```

You can import and use the Window trait extension directly through Rust:

```rust
use tauri_plugin_positioner::{WindowExt, Position};


let mut win = app.get_webview_window("main").unwrap();
let _ = win.as_ref().window().move_window(Position::TopRight);
```

## Permissions

By default all potentially dangerous plugin commands and scopes are blocked and cannot be accessed. You must modify the permissions in your `capabilities` configuration to enable these.

See the [Capabilities Overview](https://v2.tauri.app/security/capabilities/) for more information and the [step by step guide](https://v2.tauri.app/learn/security/using-plugin-permissions/) to use plugin permissions.

_src-tauri/capabilities/default.json_

```json
{
  "permissions": [
    ...,
    "positioner:default",
  ]
}
```

## [Default Permission](https://v2.tauri.app/plugin/positioner/#default-permission)

Allows the moveWindow and handleIconState APIs

#### This default permission set includes the following:

-   `allow-move-window`
-   `allow-move-window-constrained`
-   `allow-set-tray-icon-state`

## Permission Table

| Identifier | Description |
| --- | --- |
| `positioner:allow-move-window` | Enables the move\_window command without any pre-configured scope. |
| `positioner:deny-move-window` | Denies the move\_window command without any pre-configured scope. |
| `positioner:allow-move-window-constrained` | Enables the move\_window\_constrained command without any pre-configured scope. |
| `positioner:deny-move-window-constrained` | Denies the move\_window\_constrained command without any pre-configured scope. |
| `positioner:allow-set-tray-icon-state` | Enables the set\_tray\_icon\_state command without any pre-configured scope. |
| `positioner:deny-set-tray-icon-state` | Denies the set\_tray\_icon\_state command without any pre-configured scope. |
