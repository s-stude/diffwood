# Process

Source: https://v2.tauri.app/plugin/process/

[GitHub](https://github.com/tauri-apps/plugins-workspace/tree/v2/plugins/process)[npm](https://www.npmx.dev/package/@tauri-apps/plugin-process)[crates.io](https://crates.io/crates/tauri-plugin-process)

API Reference:[JavaScript API Reference](https://v2.tauri.app/reference/javascript/process/)[](https://docs.rs/tauri-plugin-process)

This plugin provides APIs to access the current process. To spawn child processes, see the [shell](https://v2.tauri.app/plugin/shell/) plugin.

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

Install the plugin-process to get started.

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
npm run tauri add process
```

**npm**

```sh
yarn run tauri add process
```

**yarn**

```sh
pnpm tauri add process
```

**pnpm**

```sh
deno task tauri add process
```

**deno**

```sh
bun tauri add process
```

**bun**

```sh
cargo tauri add process
```

**cargo**

1.  Run the following command in the `src-tauri` folder to add the plugin to the project’s dependencies in `Cargo.toml`:
    
    ```sh
    cargo add tauri-plugin-process
    ```
    
2.  Modify `lib.rs` to initialize the plugin:
    
    _src-tauri/src/lib.rs_
    
    ```rust
    #[cfg_attr(mobile, tauri::mobile_entry_point)]
    pub fn run() {
        tauri::Builder::default()
            .plugin(tauri_plugin_process::init())
            .run(tauri::generate_context!())
            .expect("error while running tauri application");
    }
    ```
    
3.  If you’d like to utilize the plugin in JavaScript then install the npm package as well:
    
    **npm**
    
    **yarn**
    
    **pnpm**
    
    **deno**
    
    **bun**
    

**npm**

```sh
npm install @tauri-apps/plugin-process
```

**yarn**

```sh
yarn add @tauri-apps/plugin-process
```

**pnpm**

```sh
pnpm add @tauri-apps/plugin-process
```

**deno**

```sh
deno add npm:@tauri-apps/plugin-process
```

**bun**

```sh
bun add @tauri-apps/plugin-process
```

## Usage

The process plugin is available in both JavaScript and Rust.

**JavaScript**

```javascript
import { exit, relaunch } from '@tauri-apps/plugin-process';
// when using `"withGlobalTauri": true`, you may use
// const { exit, relaunch } = window.__TAURI__.process;


// exits the app with the given status code
await exit(0);


// restarts the app
await relaunch();
```

**Rust**

Note that `app` is an instance of [`AppHandle`](https://docs.rs/tauri/2.0.0/tauri/struct.AppHandle.html).

```rust
// exits the app with the given status code
app.exit(0);


// restarts the app
app.restart();
```

## Permissions

By default all potentially dangerous plugin commands and scopes are blocked and cannot be accessed. You must modify the permissions in your `capabilities` configuration to enable these.

See the [Capabilities Overview](https://v2.tauri.app/security/capabilities/) for more information and the [step by step guide](https://v2.tauri.app/learn/security/using-plugin-permissions/) to use plugin permissions.

_src-tauri/capabilities/default.json_

```json
{
  "permissions": [
    ...,
    "process:default",
  ]
}
```

## [Default Permission](https://v2.tauri.app/plugin/process/#default-permission)

This permission set configures which process features are by default exposed.

#### [Granted Permissions](https://v2.tauri.app/plugin/process/#granted-permissions)

This enables to quit via `allow-exit` and restart via `allow-restart` the application.

#### This default permission set includes the following:

-   `allow-exit`
-   `allow-restart`

## Permission Table

| Identifier | Description |
| --- | --- |
| `process:allow-exit` | Enables the exit command without any pre-configured scope. |
| `process:deny-exit` | Denies the exit command without any pre-configured scope. |
| `process:allow-restart` | Enables the restart command without any pre-configured scope. |
| `process:deny-restart` | Denies the restart command without any pre-configured scope. |
