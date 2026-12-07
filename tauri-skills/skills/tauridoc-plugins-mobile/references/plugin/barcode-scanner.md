# Barcode Scanner

Source: https://v2.tauri.app/plugin/barcode-scanner/

[GitHub](https://github.com/tauri-apps/plugins-workspace/tree/v2/plugins/barcode-scanner)[npm](https://www.npmx.dev/package/@tauri-apps/plugin-barcode-scanner)[crates.io](https://crates.io/crates/tauri-plugin-barcode-scanner)

API Reference:[JavaScript API Reference](https://v2.tauri.app/reference/javascript/barcode-scanner/)[](https://docs.rs/tauri-plugin-barcode-scanner)

Allows your mobile application to use the camera to scan QR codes, EAN-13 and other kinds of barcodes.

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

Install the barcode-scanner plugin to get started.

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
npm run tauri add barcode-scanner
```

**npm**

```sh
yarn run tauri add barcode-scanner
```

**yarn**

```sh
pnpm tauri add barcode-scanner
```

**pnpm**

```sh
deno task tauri add barcode-scanner
```

**deno**

```sh
bun tauri add barcode-scanner
```

**bun**

```sh
cargo tauri add barcode-scanner
```

**cargo**

1.  Run the following command in the `src-tauri` folder to add the plugin to the project’s dependencies in `Cargo.toml`:
    
    ```sh
    cargo add tauri-plugin-barcode-scanner --target 'cfg(any(target_os = "android", target_os = "ios"))'
    ```
    
2.  Modify `lib.rs` to initialize the plugin:
    
    _src-tauri/src/lib.rs_
    
    ```rust
    #[cfg_attr(mobile, tauri::mobile_entry_point)]
    pub fn run() {
        tauri::Builder::default()
            .setup(|app| {
                #[cfg(mobile)]
                app.handle().plugin(tauri_plugin_barcode_scanner::init());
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
npm install @tauri-apps/plugin-barcode-scanner
```

**yarn**

```sh
yarn add @tauri-apps/plugin-barcode-scanner
```

**pnpm**

```sh
pnpm add @tauri-apps/plugin-barcode-scanner
```

**deno**

```sh
deno add npm:@tauri-apps/plugin-barcode-scanner
```

**bun**

```sh
bun add @tauri-apps/plugin-barcode-scanner
```

## Configuration

On iOS the barcode scanner plugin requires the `NSCameraUsageDescription` information property list value, which should describe why your app needs to use the camera.

In the `src-tauri/Info.ios.plist` file, add the following snippet:

_src-tauri/Info.ios.plist_

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
  <dict>
    <key>NSCameraUsageDescription</key>
    <string>Read QR codes</string>
  </dict>
</plist>
```

## Usage

The barcode scanner plugin is available in JavaScript.

```javascript
import { scan, Format } from '@tauri-apps/plugin-barcode-scanner';
// when using `"withGlobalTauri": true`, you may use
// const { scan, Format } = window.__TAURI__.barcodeScanner;


// `windowed: true` actually sets the webview to transparent
// instead of opening a separate view for the camera
// make sure your user interface is ready to show what is underneath with a transparent element
scan({ windowed: true, formats: [Format.QRCode] });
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
  "permissions": ["barcode-scanner:allow-scan", "barcode-scanner:allow-cancel"]
}
```

## [Default Permission](https://v2.tauri.app/plugin/barcode-scanner/#default-permission)

This permission set configures which barcode scanning features are by default exposed.

#### [Granted Permissions](https://v2.tauri.app/plugin/barcode-scanner/#granted-permissions)

It allows all barcode related features.

#### This default permission set includes the following:

-   `allow-cancel`
-   `allow-check-permissions`
-   `allow-open-app-settings`
-   `allow-request-permissions`
-   `allow-scan`
-   `allow-vibrate`

## Permission Table

| Identifier | Description |
| --- | --- |
| `barcode-scanner:allow-cancel` | Enables the cancel command without any pre-configured scope. |
| `barcode-scanner:deny-cancel` | Denies the cancel command without any pre-configured scope. |
| `barcode-scanner:allow-check-permissions` | Enables the check\_permissions command without any pre-configured scope. |
| `barcode-scanner:deny-check-permissions` | Denies the check\_permissions command without any pre-configured scope. |
| `barcode-scanner:allow-open-app-settings` | Enables the open\_app\_settings command without any pre-configured scope. |
| `barcode-scanner:deny-open-app-settings` | Denies the open\_app\_settings command without any pre-configured scope. |
| `barcode-scanner:allow-request-permissions` | Enables the request\_permissions command without any pre-configured scope. |
| `barcode-scanner:deny-request-permissions` | Denies the request\_permissions command without any pre-configured scope. |
| `barcode-scanner:allow-scan` | Enables the scan command without any pre-configured scope. |
| `barcode-scanner:deny-scan` | Denies the scan command without any pre-configured scope. |
| `barcode-scanner:allow-vibrate` | Enables the vibrate command without any pre-configured scope. |
| `barcode-scanner:deny-vibrate` | Denies the vibrate command without any pre-configured scope. |
