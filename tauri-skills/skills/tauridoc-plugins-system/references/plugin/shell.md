# Shell

Source: https://v2.tauri.app/plugin/shell/

[GitHub](https://github.com/tauri-apps/plugins-workspace/tree/v2/plugins/shell)[npm](https://www.npmx.dev/package/@tauri-apps/plugin-shell)[crates.io](https://crates.io/crates/tauri-plugin-shell)

API Reference:[JavaScript API Reference](https://v2.tauri.app/reference/javascript/shell/)[](https://docs.rs/tauri-plugin-shell)

Access the system shell. Allows you to spawn child processes.

## Supported Platforms

_This plugin requires a Rust version of at least **1.77.2**_

| Platform | Level | Notes |
| --- | --- | --- |
| windows | Full support |  |
| linux | Full support |  |
| macos | Full support |  |
| android | Partial support | Only allows to open URLs via `open` |
| ios | Partial support | Only allows to open URLs via `open` |

## Opener

If you’re looking for documentation for the `shell.open` API, check out the new [Opener plugin](https://v2.tauri.app/plugin/opener/) instead.

## Setup

Install the shell plugin to get started.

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
npm run tauri add shell
```

**npm**

```sh
yarn run tauri add shell
```

**yarn**

```sh
pnpm tauri add shell
```

**pnpm**

```sh
deno task tauri add shell
```

**deno**

```sh
bun tauri add shell
```

**bun**

```sh
cargo tauri add shell
```

**cargo**

1.  Run the following command in the `src-tauri` folder to add the plugin to the project’s dependencies in `Cargo.toml`:
    
    ```sh
    cargo add tauri-plugin-shell
    ```
    
2.  Modify `lib.rs` to initialize the plugin:
    
    _src-tauri/src/lib.rs_
    
    ```rust
    #[cfg_attr(mobile, tauri::mobile_entry_point)]
    pub fn run() {
        tauri::Builder::default()
            .plugin(tauri_plugin_shell::init())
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
npm install @tauri-apps/plugin-shell
```

**yarn**

```sh
yarn add @tauri-apps/plugin-shell
```

**pnpm**

```sh
pnpm add @tauri-apps/plugin-shell
```

**deno**

```sh
deno add npm:@tauri-apps/plugin-shell
```

**bun**

```sh
bun add @tauri-apps/plugin-shell
```

## Usage

The shell plugin is available in both JavaScript and Rust.

**JavaScript**

```javascript
import { Command } from '@tauri-apps/plugin-shell';
// when using `"withGlobalTauri": true`, you may use
// const { Command } = window.__TAURI__.shell;


let result = await Command.create('exec-sh', [
  '-c',
  "echo 'Hello World!'",
]).execute();
console.log(result);
```

**Rust**

```rust
use tauri_plugin_shell::ShellExt;


let shell = app_handle.shell();
let output = tauri::async_runtime::block_on(async move {
    shell
        .command("echo")
        .args(["Hello from Rust!"])
        .output()
        .await
        .unwrap()
});
if output.status.success() {
    println!("Result: {:?}", String::from_utf8(output.stdout));
} else {
    println!("Exit with code: {}", output.status.code().unwrap());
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
    {
      "identifier": "shell:allow-execute",
      "allow": [
        {
          "name": "exec-sh",
          "cmd": "sh",
          "args": [
            "-c",
            {
              "validator": "\\S+"
            }
          ],
          "sidecar": false
        }
      ]
    }
  ]
}
```

## [Default Permission](https://v2.tauri.app/plugin/shell/#default-permission)

This permission set configures which shell functionality is exposed by default.

#### [Granted Permissions](https://v2.tauri.app/plugin/shell/#granted-permissions)

It allows to use the `open` functionality with a reasonable scope pre-configured. It will allow opening `http(s)://`, `tel:` and `mailto:` links.

#### This default permission set includes the following:

-   `allow-open`

## Permission Table

| Identifier | Description |
| --- | --- |
| `shell:allow-execute` | Enables the execute command without any pre-configured scope. |
| `shell:deny-execute` | Denies the execute command without any pre-configured scope. |
| `shell:allow-kill` | Enables the kill command without any pre-configured scope. |
| `shell:deny-kill` | Denies the kill command without any pre-configured scope. |
| `shell:allow-open` | Enables the open command without any pre-configured scope. |
| `shell:deny-open` | Denies the open command without any pre-configured scope. |
| `shell:allow-spawn` | Enables the spawn command without any pre-configured scope. |
| `shell:deny-spawn` | Denies the spawn command without any pre-configured scope. |
| `shell:allow-stdin-write` | Enables the stdin\_write command without any pre-configured scope. |
| `shell:deny-stdin-write` | Denies the stdin\_write command without any pre-configured scope. |
