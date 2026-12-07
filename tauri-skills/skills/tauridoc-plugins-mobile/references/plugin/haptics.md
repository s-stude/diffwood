# Haptics

Source: https://v2.tauri.app/plugin/haptics/

[GitHub](https://github.com/tauri-apps/plugins-workspace/tree/v2/plugins/haptics)[npm](https://www.npmx.dev/package/@tauri-apps/plugin-haptics)[crates.io](https://crates.io/crates/tauri-plugin-haptics)

API Reference:[JavaScript API Reference](https://v2.tauri.app/reference/javascript/haptics/)[](https://docs.rs/tauri-plugin-haptics)

Haptic feedback and vibrations on Android and iOS.

There are no standards/requirements for vibration support on Android, so the feedback APIs may not work correctly on more affordable phones, including recently released ones.

## Supported Platforms

_This plugin requires a Rust version of at least **1.77.2**_

| Platform | Level | Notes |
| --- | --- | --- |
| windows | No support |  |
| linux | No support |  |
| macos | No support |  |
| android | Full support |  |
| ios | Full support |  |

## Setup

Install the haptics plugin to get started.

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
npm run tauri add haptics
```

**npm**

```sh
yarn run tauri add haptics
```

**yarn**

```sh
pnpm tauri add haptics
```

**pnpm**

```sh
deno task tauri add haptics
```

**deno**

```sh
bun tauri add haptics
```

**bun**

```sh
cargo tauri add haptics
```

**cargo**

1.  Run the following command in the `src-tauri` folder to add the plugin to the project’s dependencies in `Cargo.toml`:
    
    ```sh
    cargo add tauri-plugin-haptics --target 'cfg(any(target_os = "android", target_os = "ios"))'
    ```
    
2.  Modify `lib.rs` to initialize the plugin:
    
    _src-tauri/src/lib.rs_
    
    ```rust
    #[cfg_attr(mobile, tauri::mobile_entry_point)]
    pub fn run() {
        tauri::Builder::default()
            .setup(|app| {
                #[cfg(mobile)]
                app.handle().plugin(tauri_plugin_haptics::init());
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
npm install @tauri-apps/plugin-haptics
```

**yarn**

```sh
yarn add @tauri-apps/plugin-haptics
```

**pnpm**

```sh
pnpm add @tauri-apps/plugin-haptics
```

**deno**

```sh
deno add npm:@tauri-apps/plugin-haptics
```

**bun**

```sh
bun add @tauri-apps/plugin-haptics
```

## Usage

The haptics plugin is available in JavaScript.

```javascript
import {
  vibrate,
  impactFeedback,
  notificationFeedback,
  selectionFeedback,
} from '@tauri-apps/plugin-haptics';


await vibrate(1);
await impactFeedback('medium');
await notificationFeedback('warning');
await selectionFeedback();
```

## Permissions

By default all potentially dangerous plugin commands and scopes are blocked and cannot be accessed. You must modify the permissions in your `capabilities` configuration to enable these.

See the [Capabilities Overview](https://v2.tauri.app/security/capabilities/) for more information and the [step by step guide](https://v2.tauri.app/learn/security/using-plugin-permissions/) to use plugin permissions.

_src-tauri/capabilities/mobile.json_

```json
{
  "$schema": "../gen/schemas/mobile-schema.json",
  "identifier": "mobile-capability",
  "windows": ["main"],
  "platforms": ["iOS", "android"],
  "permissions": [
    "haptics:allow-impact-feedback",
    "haptics:allow-notification-feedback",
    "haptics:allow-selection-feedback",
    "haptics:allow-vibrate"
  ]
}
```

## [Permission Table](https://v2.tauri.app/plugin/haptics/#permission-table)

| Identifier | Description |
| --- | --- |
| `haptics:allow-impact-feedback` | Enables the impact\_feedback command without any pre-configured scope. |
| `haptics:deny-impact-feedback` | Denies the impact\_feedback command without any pre-configured scope. |
| `haptics:allow-notification-feedback` | Enables the notification\_feedback command without any pre-configured scope. |
| `haptics:deny-notification-feedback` | Denies the notification\_feedback command without any pre-configured scope. |
| `haptics:allow-selection-feedback` | Enables the selection\_feedback command without any pre-configured scope. |
| `haptics:deny-selection-feedback` | Denies the selection\_feedback command without any pre-configured scope. |
| `haptics:allow-vibrate` | Enables the vibrate command without any pre-configured scope. |
| `haptics:deny-vibrate` | Denies the vibrate command without any pre-configured scope. |
