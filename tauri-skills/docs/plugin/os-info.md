# OS Information

Source: https://v2.tauri.app/plugin/os-info/

[GitHub](https://github.com/tauri-apps/plugins-workspace/tree/v2/plugins/os)[npm](https://www.npmx.dev/package/@tauri-apps/plugin-os)[crates.io](https://crates.io/crates/tauri-plugin-os)

API Reference:[JavaScript API Reference](https://v2.tauri.app/reference/javascript/os/)[](https://docs.rs/tauri-plugin-os)

Read information about the operating system using the OS Information plugin.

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

Install the OS Information plugin to get started.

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
npm run tauri add os
```

**npm**

```sh
yarn run tauri add os
```

**yarn**

```sh
pnpm tauri add os
```

**pnpm**

```sh
deno task tauri add os
```

**deno**

```sh
bun tauri add os
```

**bun**

```sh
cargo tauri add os
```

**cargo**

1.  Run the following command in the `src-tauri` folder to add the plugin to the project’s dependencies in `Cargo.toml`:
    
    ```sh
    cargo add tauri-plugin-os
    ```
    
2.  Modify `lib.rs` to initialize the plugin:
    
    _src-tauri/src/lib.rs_
    
    ```rust
    #[cfg_attr(mobile, tauri::mobile_entry_point)]
    pub fn run() {
        tauri::Builder::default()
            .plugin(tauri_plugin_os::init())
            .run(tauri::generate_context!())
            .expect("error while running tauri application");
    }
    ```
    
3.  If you’d like to use in JavaScript then install the npm package as well:
    
    **npm**
    
    **yarn**
    
    **pnpm**
    
    **deno**
    
    **bun**
    

**npm**

```sh
npm install @tauri-apps/plugin-os
```

**yarn**

```sh
yarn add @tauri-apps/plugin-os
```

**pnpm**

```sh
pnpm add @tauri-apps/plugin-os
```

**deno**

```sh
deno add npm:@tauri-apps/plugin-os
```

**bun**

```sh
bun add @tauri-apps/plugin-os
```

## Usage

With this plugin you can query multiple information from current operational system. See all available functions in the [JavaScript API](https://v2.tauri.app/reference/javascript/os/) or [Rust API](https://docs.rs/tauri-plugin-os/) references.

#### Example: OS Platform

`platform` returns a string describing the specific operating system in use. The value is set at compile time. Possible values are `linux`, `macos`, `ios`, `freebsd`, `dragonfly`, `netbsd`, `openbsd`, `solaris`, `android`, `windows`.

**JavaScript**

```javascript
import { platform } from '@tauri-apps/plugin-os';
// when using `"withGlobalTauri": true`, you may use
// const { platform } = window.__TAURI__.os;


const currentPlatform = platform();
console.log(currentPlatform);
// Prints "windows" to the console
```

**Rust**

```rust
let platform = tauri_plugin_os::platform();
println!("Platform: {}", platform);
// Prints "windows" to the terminal
```

## Permissions

By default all potentially dangerous plugin commands and scopes are blocked and cannot be accessed. You must modify the permissions in your `capabilities` configuration to enable these.

See the [Capabilities Overview](https://v2.tauri.app/security/capabilities/) for more information and the [step by step guide](https://v2.tauri.app/learn/security/using-plugin-permissions/) to use plugin permissions.

_src-tauri/capabilities/default.json_

```json
{
  "permissions": [
    ...,
    "os:default"
  ]
}
```

## [Default Permission](https://v2.tauri.app/plugin/os-info/#default-permission)

This permission set configures which operating system information are available to gather from the frontend.

#### [Granted Permissions](https://v2.tauri.app/plugin/os-info/#granted-permissions)

All information except the host name are available.

#### This default permission set includes the following:

-   `allow-arch`
-   `allow-exe-extension`
-   `allow-family`
-   `allow-locale`
-   `allow-os-type`
-   `allow-platform`
-   `allow-version`

## Permission Table

| Identifier | Description |
| --- | --- |
| `os:allow-arch` | Enables the arch command without any pre-configured scope. |
| `os:deny-arch` | Denies the arch command without any pre-configured scope. |
| `os:allow-exe-extension` | Enables the exe\_extension command without any pre-configured scope. |
| `os:deny-exe-extension` | Denies the exe\_extension command without any pre-configured scope. |
| `os:allow-family` | Enables the family command without any pre-configured scope. |
| `os:deny-family` | Denies the family command without any pre-configured scope. |
| `os:allow-hostname` | Enables the hostname command without any pre-configured scope. |
| `os:deny-hostname` | Denies the hostname command without any pre-configured scope. |
| `os:allow-locale` | Enables the locale command without any pre-configured scope. |
| `os:deny-locale` | Denies the locale command without any pre-configured scope. |
| `os:allow-os-type` | Enables the os\_type command without any pre-configured scope. |
| `os:deny-os-type` | Denies the os\_type command without any pre-configured scope. |
| `os:allow-platform` | Enables the platform command without any pre-configured scope. |
| `os:deny-platform` | Denies the platform command without any pre-configured scope. |
| `os:allow-version` | Enables the version command without any pre-configured scope. |
| `os:deny-version` | Denies the version command without any pre-configured scope. |
