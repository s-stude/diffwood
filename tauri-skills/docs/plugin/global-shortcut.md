# Global Shortcut

Source: https://v2.tauri.app/plugin/global-shortcut/

[GitHub](https://github.com/tauri-apps/plugins-workspace/tree/v2/plugins/global-shortcut)[npm](https://www.npmx.dev/package/@tauri-apps/plugin-global-shortcut)[crates.io](https://crates.io/crates/tauri-plugin-global-shortcut)

API Reference:[JavaScript API Reference](https://v2.tauri.app/reference/javascript/global-shortcut/)[](https://docs.rs/tauri-plugin-global-shortcut)

Register global shortcuts.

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

Install the global-shortcut plugin to get started.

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
npm run tauri add global-shortcut
```

**npm**

```sh
yarn run tauri add global-shortcut
```

**yarn**

```sh
pnpm tauri add global-shortcut
```

**pnpm**

```sh
deno task tauri add global-shortcut
```

**deno**

```sh
bun tauri add global-shortcut
```

**bun**

```sh
cargo tauri add global-shortcut
```

**cargo**

1.  Run the following command in the `src-tauri` folder to add the plugin to the project’s dependencies in `Cargo.toml`:
    
    ```sh
    cargo add tauri-plugin-global-shortcut --target 'cfg(any(target_os = "macos", windows, target_os = "linux"))'
    ```
    
2.  Modify `lib.rs` to initialize the plugin:
    
    _src-tauri/src/lib.rs_
    
    ```rust
    pub fn run() {
        tauri::Builder::default()
            .setup(|app| {
                #[cfg(desktop)]
                app.handle().plugin(tauri_plugin_global_shortcut::Builder::new().build());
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
npm install @tauri-apps/plugin-global-shortcut
```

**yarn**

```sh
yarn add @tauri-apps/plugin-global-shortcut
```

**pnpm**

```sh
pnpm add @tauri-apps/plugin-global-shortcut
```

**deno**

```sh
deno add npm:@tauri-apps/plugin-global-shortcut
```

**bun**

```sh
bun add @tauri-apps/plugin-global-shortcut
```

## Usage

The global-shortcut plugin is available in both JavaScript and Rust.

**JavaScript**

```javascript
import { register } from '@tauri-apps/plugin-global-shortcut';
// when using `"withGlobalTauri": true`, you may use
// const { register } = window.__TAURI__.globalShortcut;


await register('CommandOrControl+Shift+C', () => {
  console.log('Shortcut triggered');
});
```

**Rust**

_src-tauri/src/lib.rs_

```rust
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            #[cfg(desktop)]
            {
                use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};


                let ctrl_n_shortcut = Shortcut::new(Some(Modifiers::CONTROL), Code::KeyN);
                app.handle().plugin(
                    tauri_plugin_global_shortcut::Builder::new().with_handler(move |_app, shortcut, event| {
                        println!("{:?}", shortcut);
                        if shortcut == &ctrl_n_shortcut {
                            match event.state() {
                              ShortcutState::Pressed => {
                                println!("Ctrl-N Pressed!");
                              }
                              ShortcutState::Released => {
                                println!("Ctrl-N Released!");
                              }
                            }
                        }
                    })
                    .build(),
                )?;


                app.global_shortcut().register(ctrl_n_shortcut)?;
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
  "$schema": "../gen/schemas/desktop-schema.json",
  "identifier": "main-capability",
  "description": "Capability for the main window",
  "windows": ["main"],
  "permissions": [
    "global-shortcut:allow-is-registered",
    "global-shortcut:allow-register",
    "global-shortcut:allow-unregister"
  ]
}
```

## [Default Permission](https://v2.tauri.app/plugin/global-shortcut/#default-permission)

No features are enabled by default, as we believe the shortcuts can be inherently dangerous and it is application specific if specific shortcuts should be registered or unregistered.

## Permission Table

| Identifier | Description |
| --- | --- |
| `global-shortcut:allow-is-registered` | Enables the is\_registered command without any pre-configured scope. |
| `global-shortcut:deny-is-registered` | Denies the is\_registered command without any pre-configured scope. |
| `global-shortcut:allow-register` | Enables the register command without any pre-configured scope. |
| `global-shortcut:deny-register` | Denies the register command without any pre-configured scope. |
| `global-shortcut:allow-register-all` | Enables the register\_all command without any pre-configured scope. |
| `global-shortcut:deny-register-all` | Denies the register\_all command without any pre-configured scope. |
| `global-shortcut:allow-unregister` | Enables the unregister command without any pre-configured scope. |
| `global-shortcut:deny-unregister` | Denies the unregister command without any pre-configured scope. |
| `global-shortcut:allow-unregister-all` | Enables the unregister\_all command without any pre-configured scope. |
| `global-shortcut:deny-unregister-all` | Denies the unregister\_all command without any pre-configured scope. |
