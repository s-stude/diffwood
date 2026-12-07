# Websocket

Source: https://v2.tauri.app/plugin/websocket/

[GitHub](https://github.com/tauri-apps/plugins-workspace/tree/v2/plugins/websocket)[npm](https://www.npmx.dev/package/@tauri-apps/plugin-websocket)[crates.io](https://crates.io/crates/tauri-plugin-websocket)

API Reference:[JavaScript API Reference](https://v2.tauri.app/reference/javascript/websocket/)[](https://docs.rs/tauri-plugin-websocket)

Open a WebSocket connection using a Rust client in JavaScript.

## Supported Platforms

_This plugin requires a Rust version of at least **1.77.2**_

| Platform | Level | Notes |
| --- | --- | --- |
| windows | Full support |  |
| linux | Full support |  |
| macos | Full support |  |
| android | Full support |  |
| ios | Full support |  |

## Setup

Install the websocket plugin to get started.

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
npm run tauri add websocket
```

**npm**

```sh
yarn run tauri add websocket
```

**yarn**

```sh
pnpm tauri add websocket
```

**pnpm**

```sh
deno task tauri add websocket
```

**deno**

```sh
bun tauri add websocket
```

**bun**

```sh
cargo tauri add websocket
```

**cargo**

1.  Run the following command in the `src-tauri` folder to add the plugin to the project’s dependencies in `Cargo.toml`:
    
    ```sh
    cargo add tauri-plugin-websocket
    ```
    
2.  Modify `lib.rs` to initialize the plugin:
    
    _src-tauri/src/lib.rs_
    
    ```rust
    #[cfg_attr(mobile, tauri::mobile_entry_point)]
    pub fn run() {
        tauri::Builder::default()
            .plugin(tauri_plugin_websocket::init())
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
npm install @tauri-apps/plugin-websocket
```

**yarn**

```sh
yarn add @tauri-apps/plugin-websocket
```

**pnpm**

```sh
pnpm add @tauri-apps/plugin-websocket
```

**deno**

```sh
deno add npm:@tauri-apps/plugin-websocket
```

**bun**

```sh
bun add @tauri-apps/plugin-websocket
```

## Usage

The websocket plugin is available in JavaScript.

```javascript
import WebSocket from '@tauri-apps/plugin-websocket';
// when using `"withGlobalTauri": true`, you may use
// const WebSocket = window.__TAURI__.websocket;


const ws = await WebSocket.connect('ws://127.0.0.1:8080');


const removeListener = ws.addListener((msg) => {
  console.log('Received Message:', msg);
});


await ws.send('Hello World!');


// optionally remove the listener
removeListener();


await ws.disconnect();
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
  "permissions": ["websocket:default"]
}
```

## [Default Permission](https://v2.tauri.app/plugin/websocket/#default-permission)

Allows connecting and sending data to a WebSocket server

#### This default permission set includes the following:

-   `allow-connect`
-   `allow-send`

## Permission Table

| Identifier | Description |
| --- | --- |
| `websocket:allow-connect` | Enables the connect command without any pre-configured scope. |
| `websocket:deny-connect` | Denies the connect command without any pre-configured scope. |
| `websocket:allow-send` | Enables the send command without any pre-configured scope. |
| `websocket:deny-send` | Denies the send command without any pre-configured scope. |
