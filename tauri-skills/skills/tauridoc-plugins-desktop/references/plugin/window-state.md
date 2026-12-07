# Window State

Source: https://v2.tauri.app/plugin/window-state/

[GitHub](https://github.com/tauri-apps/plugins-workspace/tree/v2/plugins/window-state)[npm](https://www.npmx.dev/package/@tauri-apps/plugin-window-state)[crates.io](https://crates.io/crates/tauri-plugin-window-state)

API Reference:[JavaScript API Reference](https://v2.tauri.app/reference/javascript/window-state/)[](https://docs.rs/tauri-plugin-window-state)

Save window positions and sizes and restore them when the app is reopened.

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

Install the window-state plugin to get started.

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
npm run tauri add window-state
```

**npm**

```sh
yarn run tauri add window-state
```

**yarn**

```sh
pnpm tauri add window-state
```

**pnpm**

```sh
deno task tauri add window-state
```

**deno**

```sh
bun tauri add window-state
```

**bun**

```sh
cargo tauri add window-state
```

**cargo**

1.  Run the following command in the `src-tauri` folder to add the plugin to the project’s dependencies in `Cargo.toml`:
    
    ```sh
    cargo add tauri-plugin-window-state --target 'cfg(any(target_os = "macos", windows, target_os = "linux"))'
    ```
    
2.  Modify `lib.rs` to initialize the plugin:
    
    _src-tauri/src/lib.rs_
    
    ```rust
    #[cfg_attr(mobile, tauri::mobile_entry_point)]
    pub fn run() {
        tauri::Builder::default()
            .setup(|app| {
                #[cfg(desktop)]
                app.handle().plugin(tauri_plugin_window_state::Builder::default().build());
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
npm install @tauri-apps/plugin-window-state
```

**yarn**

```sh
yarn add @tauri-apps/plugin-window-state
```

**pnpm**

```sh
pnpm add @tauri-apps/plugin-window-state
```

**deno**

```sh
deno add npm:@tauri-apps/plugin-window-state
```

**bun**

```sh
bun add @tauri-apps/plugin-window-state
```

## Usage

After adding the window-state plugin, all windows will remember their state when the app is being closed and will restore to their previous state on the next launch.

You can also access the window-state plugin in both JavaScript and Rust.

> **Tip**
> 
> Restoring the state will happen after window creation, so to prevent the window from flashing, you can set `visible` to `false` when creating the window, the plugin will show the window when it restores the state

### JavaScript

You can use `saveWindowState` to manually save the window state:

```javascript
import { saveWindowState, StateFlags } from '@tauri-apps/plugin-window-state';
// when using `"withGlobalTauri": true`, you may use
// const { saveWindowState, StateFlags } = window.__TAURI__.windowState;


saveWindowState(StateFlags.ALL);
```

Similarly you can manually restore a window’s state from disk:

```javascript
import {
  restoreStateCurrent,
  StateFlags,
} from '@tauri-apps/plugin-window-state';
// when using `"withGlobalTauri": true`, you may use
// const { restoreStateCurrent, StateFlags } = window.__TAURI__.windowState;


restoreStateCurrent(StateFlags.ALL);
```

### Rust

You can use the `save_window_state()` method exposed by the `AppHandleExt` trait:

```rust
use tauri_plugin_window_state::{AppHandleExt, StateFlags};


// `tauri::AppHandle` now has the following additional method
app.save_window_state(StateFlags::all()); // will save the state of all open windows to disk
```

Similarly you can manually restore a window’s state from disk using the `restore_state()` method exposed by the `WindowExt` trait:

```rust
use tauri_plugin_window_state::{WindowExt, StateFlags};


// all `Window` types now have the following additional method
window.restore_state(StateFlags::all()); // will restore the window's state from disk
```

## Permissions

By default all potentially dangerous plugin commands and scopes are blocked and cannot be accessed. You must modify the permissions in your `capabilities` configuration to enable these.

See the [Capabilities Overview](https://v2.tauri.app/security/capabilities/) for more information and the [step by step guide](https://v2.tauri.app/learn/security/using-plugin-permissions/) to use plugin permissions.

_src-tauri/capabilities/default.json_

```json
{
  "permissions": [
    ...,
    "window-state:default",
  ]
}
```

## [Default Permission](https://v2.tauri.app/plugin/window-state/#default-permission)

This permission set configures what kind of operations are available from the window state plugin.

#### [Granted Permissions](https://v2.tauri.app/plugin/window-state/#granted-permissions)

All operations are enabled by default.

#### This default permission set includes the following:

-   `allow-filename`
-   `allow-restore-state`
-   `allow-save-window-state`

## Permission Table

| Identifier | Description |
| --- | --- |
| `window-state:allow-filename` | Enables the filename command without any pre-configured scope. |
| `window-state:deny-filename` | Denies the filename command without any pre-configured scope. |
| `window-state:allow-restore-state` | Enables the restore\_state command without any pre-configured scope. |
| `window-state:deny-restore-state` | Denies the restore\_state command without any pre-configured scope. |
| `window-state:allow-save-window-state` | Enables the save\_window\_state command without any pre-configured scope. |
| `window-state:deny-save-window-state` | Denies the save\_window\_state command without any pre-configured scope. |
