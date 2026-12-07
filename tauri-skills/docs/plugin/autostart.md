# Autostart

Source: https://v2.tauri.app/plugin/autostart/

[GitHub](https://github.com/tauri-apps/plugins-workspace/tree/v2/plugins/autostart)[npm](https://www.npmx.dev/package/@tauri-apps/plugin-autostart)[crates.io](https://crates.io/crates/tauri-plugin-autostart)

API Reference:[JavaScript API Reference](https://v2.tauri.app/reference/javascript/autostart/)[](https://docs.rs/tauri-plugin-autostart)

Automatically launch your application at system startup.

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

Install the autostart plugin to get started.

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
npm run tauri add autostart
```

**npm**

```sh
yarn run tauri add autostart
```

**yarn**

```sh
pnpm tauri add autostart
```

**pnpm**

```sh
deno task tauri add autostart
```

**deno**

```sh
bun tauri add autostart
```

**bun**

```sh
cargo tauri add autostart
```

**cargo**

1.  Run the following command in the `src-tauri` folder to add the plugin to the project’s dependencies in `Cargo.toml`:
    
    ```sh
    cargo add tauri-plugin-autostart --target 'cfg(any(target_os = "macos", windows, target_os = "linux"))'
    ```
    
2.  Modify `lib.rs` to initialize the plugin:
    
    _src-tauri/src/lib.rs_
    
    ```rust
    #[cfg_attr(mobile, tauri::mobile_entry_point)]
    pub fn run() {
        tauri::Builder::default()
            .setup(|app| {
                #[cfg(desktop)]
                app.handle().plugin(tauri_plugin_autostart::init(tauri_plugin_autostart::MacosLauncher::LaunchAgent, Some(vec!["--flag1", "--flag2"]) /* arbitrary number of args to pass to your app */));
                Ok(())
            })
            .run(tauri::generate_context!())
            .expect("error while running tauri application");
    }
    ```
    
3.  You can install the JavaScript Guest bindings using your preferred JavaScript package manager:
    
    **npm**
    
    **yarn**
    
    **pnpm**
    
    **deno**
    
    **bun**
    

**npm**

```sh
npm install @tauri-apps/plugin-autostart
```

**yarn**

```sh
yarn add @tauri-apps/plugin-autostart
```

**pnpm**

```sh
pnpm add @tauri-apps/plugin-autostart
```

**deno**

```sh
deno add npm:@tauri-apps/plugin-autostart
```

**bun**

```sh
bun add @tauri-apps/plugin-autostart
```

## Usage

The autostart plugin is available in both JavaScript and Rust.

**JavaScript**

```javascript
import { enable, isEnabled, disable } from '@tauri-apps/plugin-autostart';
// when using `"withGlobalTauri": true`, you may use
// const { enable, isEnabled, disable } = window.__TAURI__.autostart;


// Enable autostart
await enable();
// Check enable state
console.log(`registered for autostart? ${await isEnabled()}`);
// Disable autostart
disable();
```

**Rust**

```rust
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            #[cfg(desktop)]
            {
                use tauri_plugin_autostart::MacosLauncher;
                use tauri_plugin_autostart::ManagerExt;


                app.handle().plugin(tauri_plugin_autostart::init(
                    MacosLauncher::LaunchAgent,
                    Some(vec!["--flag1", "--flag2"]),
                ));


                // Get the autostart manager
                let autostart_manager = app.autolaunch();
                // Enable autostart
                let _ = autostart_manager.enable();
                // Check enable state
                println!("registered for autostart? {}", autostart_manager.is_enabled().unwrap());
                // Disable autostart
                let _ = autostart_manager.disable();
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
```

## Permissions

By default all potentially dangerous plugin commands and scopes are blocked and cannot be accessed. You must modify the permissions in your `capabilities` configuration to enable these.

See the [Capabilities Overview](https://v2.tauri.app/security/capabilities/) for more information and the [step by step guide](https://v2.tauri.app/learn/security/using-plugin-permissions/) to use plugin permissions.

_src-tauri/capabilities/default.json_

```json
{
  "permissions": [
    ...,
    "autostart:allow-enable",
    "autostart:allow-disable",
    "autostart:allow-is-enabled"
  ]
}
```

## [Default Permission](https://v2.tauri.app/plugin/autostart/#default-permission)

This permission set configures if your application can enable or disable auto starting the application on boot.

#### [Granted Permissions](https://v2.tauri.app/plugin/autostart/#granted-permissions)

It allows all to check, enable and disable the automatic start on boot.

#### This default permission set includes the following:

-   `allow-enable`
-   `allow-disable`
-   `allow-is-enabled`

## Permission Table

| Identifier | Description |
| --- | --- |
| `autostart:allow-disable` | Enables the disable command without any pre-configured scope. |
| `autostart:deny-disable` | Denies the disable command without any pre-configured scope. |
| `autostart:allow-enable` | Enables the enable command without any pre-configured scope. |
| `autostart:deny-enable` | Denies the enable command without any pre-configured scope. |
| `autostart:allow-is-enabled` | Enables the is\_enabled command without any pre-configured scope. |
| `autostart:deny-is-enabled` | Denies the is\_enabled command without any pre-configured scope. |
