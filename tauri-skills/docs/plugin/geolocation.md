# Geolocation

Source: https://v2.tauri.app/plugin/geolocation/

[GitHub](https://github.com/tauri-apps/plugins-workspace/tree/v2/plugins/geolocation)[npm](https://www.npmx.dev/package/@tauri-apps/plugin-geolocation)[crates.io](https://crates.io/crates/tauri-plugin-geolocation)

API Reference:[JavaScript API Reference](https://v2.tauri.app/reference/javascript/geolocation/)[](https://docs.rs/tauri-plugin-geolocation)

Get and track the device’s current position, including information about altitude, heading, and speed (if available).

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

Install the geolocation plugin to get started.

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
npm run tauri add geolocation
```

**npm**

```sh
yarn run tauri add geolocation
```

**yarn**

```sh
pnpm tauri add geolocation
```

**pnpm**

```sh
deno task tauri add geolocation
```

**deno**

```sh
bun tauri add geolocation
```

**bun**

```sh
cargo tauri add geolocation
```

**cargo**

1.  Run the following command in the `src-tauri` folder to add the plugin to the project’s dependencies in `Cargo.toml`:
    
    ```sh
    cargo add tauri-plugin-geolocation --target 'cfg(any(target_os = "android", target_os = "ios"))'
    ```
    
2.  Modify `lib.rs` to initialize the plugin:
    
    _src-tauri/src/lib.rs_
    
    ```rust
    #[cfg_attr(mobile, tauri::mobile_entry_point)]
    pub fn run() {
        tauri::Builder::default()
            .setup(|app| {
                #[cfg(mobile)]
                app.handle().plugin(tauri_plugin_geolocation::init());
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
npm install @tauri-apps/plugin-geolocation
```

**yarn**

```sh
yarn add @tauri-apps/plugin-geolocation
```

**pnpm**

```sh
pnpm add @tauri-apps/plugin-geolocation
```

**deno**

```sh
deno add npm:@tauri-apps/plugin-geolocation
```

**bun**

```sh
bun add @tauri-apps/plugin-geolocation
```

## Configuration

### iOS

Apple requires privacy descriptions to be specified in Info.plist for location information, where you should describe why your app needs to access it. Illustrated below is an example description:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
    <dict>
        <key>NSLocationWhenInUseUsageDescription</key>
        <string>Required to do XY</string>
    </dict>
</plist>
```

### Android

This plugin automatically adds the following permissions to your `AndroidManifest.xml` file:

```xml
<uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />
<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />
```

If your app requires GPS functionality to function, you should add the following to your `AndroidManifest.xml` file:

```xml
<uses-feature android:name="android.hardware.location.gps" android:required="true" />
```

The Google Play Store uses this property to decide whether it should show the app to devices without GPS capabilities.

## Usage

The geolocation plugin is available in JavaScript.

```javascript
import {
  checkPermissions,
  requestPermissions,
  getCurrentPosition,
  watchPosition,
} from '@tauri-apps/plugin-geolocation';


let permissions = await checkPermissions();
if (
  permissions.location === 'prompt' ||
  permissions.location === 'prompt-with-rationale'
) {
  permissions = await requestPermissions(['location']);
}


if (permissions.location === 'granted') {
  const pos = await getCurrentPosition();


  await watchPosition(
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
    (pos) => {
      console.log(pos);
    }
  );
}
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
    "core:default",
    "geolocation:allow-check-permissions",
    "geolocation:allow-request-permissions",
    "geolocation:allow-get-current-position",
    "geolocation:allow-watch-position"
  ]
}
```

## [Permission Table](https://v2.tauri.app/plugin/geolocation/#permission-table)

| Identifier | Description |
| --- | --- |
| `geolocation:allow-check-permissions` | Enables the check\_permissions command without any pre-configured scope. |
| `geolocation:deny-check-permissions` | Denies the check\_permissions command without any pre-configured scope. |
| `geolocation:allow-clear-permissions` | Enables the clear\_permissions command without any pre-configured scope. |
| `geolocation:deny-clear-permissions` | Denies the clear\_permissions command without any pre-configured scope. |
| `geolocation:allow-clear-watch` | Enables the clear\_watch command without any pre-configured scope. |
| `geolocation:deny-clear-watch` | Denies the clear\_watch command without any pre-configured scope. |
| `geolocation:allow-get-current-position` | Enables the get\_current\_position command without any pre-configured scope. |
| `geolocation:deny-get-current-position` | Denies the get\_current\_position command without any pre-configured scope. |
| `geolocation:allow-request-permissions` | Enables the request\_permissions command without any pre-configured scope. |
| `geolocation:deny-request-permissions` | Denies the request\_permissions command without any pre-configured scope. |
| `geolocation:allow-watch-position` | Enables the watch\_position command without any pre-configured scope. |
| `geolocation:deny-watch-position` | Denies the watch\_position command without any pre-configured scope. |
