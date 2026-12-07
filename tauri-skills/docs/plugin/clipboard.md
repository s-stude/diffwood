# Clipboard

Source: https://v2.tauri.app/plugin/clipboard/

[GitHub](https://github.com/tauri-apps/plugins-workspace/tree/v2/plugins/clipboard-manager)[npm](https://www.npmx.dev/package/@tauri-apps/plugin-clipboard-manager)[crates.io](https://crates.io/crates/tauri-plugin-clipboard-manager)

API Reference:[JavaScript API Reference](https://v2.tauri.app/reference/javascript/clipboard-manager/)[](https://docs.rs/tauri-plugin-clipboard-manager)

Read and write to the system clipboard using the clipboard plugin.

## Supported Platforms

_This plugin requires a Rust version of at least **1.77.2**_

| Platform | Level | Notes |
| --- | --- | --- |
| windows | Full support |  |
| linux | Full support |  |
| macos | Full support |  |
| android | Partial support | Only plain-text content support |
| ios | Partial support | Only plain-text content support |

## Setup

Install the clipboard plugin to get started.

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
npm run tauri add clipboard-manager
```

**npm**

```sh
yarn run tauri add clipboard-manager
```

**yarn**

```sh
pnpm tauri add clipboard-manager
```

**pnpm**

```sh
deno task tauri add clipboard-manager
```

**deno**

```sh
bun tauri add clipboard-manager
```

**bun**

```sh
cargo tauri add clipboard-manager
```

**cargo**

1.  Run the following command in the `src-tauri` folder to add the plugin to the project’s dependencies in `Cargo.toml`:
    
    ```sh
    cargo add tauri-plugin-clipboard-manager
    ```
    
2.  Modify `lib.rs` to initialize the plugin:
    
    _src-tauri/src/lib.rs_
    
    ```rust
    #[cfg_attr(mobile, tauri::mobile_entry_point)]
    pub fn run() {
        tauri::Builder::default()
            .plugin(tauri_plugin_clipboard_manager::init())
            .run(tauri::generate_context!())
            .expect("error while running tauri application");
    }
    ```
    
3.  If you’d like to manage the clipboard in JavaScript then install the npm package as well:
    
    **npm**
    
    **yarn**
    
    **pnpm**
    
    **deno**
    
    **bun**
    

**npm**

```sh
npm install @tauri-apps/plugin-clipboard-manager
```

**yarn**

```sh
yarn add @tauri-apps/plugin-clipboard-manager
```

**pnpm**

```sh
pnpm add @tauri-apps/plugin-clipboard-manager
```

**deno**

```sh
deno add npm:@tauri-apps/plugin-clipboard-manager
```

**bun**

```sh
bun add @tauri-apps/plugin-clipboard-manager
```

## Usage

The clipboard plugin is available in both JavaScript and Rust.

**JavaScript**

```javascript
import { writeText, readText } from '@tauri-apps/plugin-clipboard-manager';
// when using `"withGlobalTauri": true`, you may use
// const { writeText, readText } = window.__TAURI__.clipboardManager;


// Write content to clipboard
await writeText('Tauri is awesome!');


// Read content from clipboard
const content = await readText();
console.log(content);
// Prints "Tauri is awesome!" to the console
```

**Rust**

```rust
use tauri_plugin_clipboard_manager::ClipboardExt;


app.clipboard().write_text("Tauri is awesome!".to_string()).unwrap();


// Read content from clipboard
let content = app.clipboard().read_text();
println!("{:?}", content.unwrap());
// Prints "Tauri is awesome!" to the terminal
```

## [Default Permission](https://v2.tauri.app/plugin/clipboard/#default-permission)

No features are enabled by default, as we believe the clipboard can be inherently dangerous and it is application specific if read and/or write access is needed.

Clipboard interaction needs to be explicitly enabled.

## Permission Table

| Identifier | Description |
| --- | --- |
| `clipboard-manager:allow-clear` | Enables the clear command without any pre-configured scope. |
| `clipboard-manager:deny-clear` | Denies the clear command without any pre-configured scope. |
| `clipboard-manager:allow-read-image` | Enables the read\_image command without any pre-configured scope. |
| `clipboard-manager:deny-read-image` | Denies the read\_image command without any pre-configured scope. |
| `clipboard-manager:allow-read-text` | Enables the read\_text command without any pre-configured scope. |
| `clipboard-manager:deny-read-text` | Denies the read\_text command without any pre-configured scope. |
| `clipboard-manager:allow-write-html` | Enables the write\_html command without any pre-configured scope. |
| `clipboard-manager:deny-write-html` | Denies the write\_html command without any pre-configured scope. |
| `clipboard-manager:allow-write-image` | Enables the write\_image command without any pre-configured scope. |
| `clipboard-manager:deny-write-image` | Denies the write\_image command without any pre-configured scope. |
| `clipboard-manager:allow-write-text` | Enables the write\_text command without any pre-configured scope. |
| `clipboard-manager:deny-write-text` | Denies the write\_text command without any pre-configured scope. |
