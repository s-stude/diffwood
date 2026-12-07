# Localhost

Source: https://v2.tauri.app/plugin/localhost/

[GitHub](https://github.com/tauri-apps/plugins-workspace/tree/v2/plugins/localhost)[crates.io](https://crates.io/crates/tauri-plugin-localhost)

API Reference:[](https://docs.rs/tauri-plugin-localhost)

Expose your app’s assets through a localhost server instead of the default custom protocol.

> **Caution**
> 
> This plugin brings considerable security risks and you should only use it if you know what you are doing. If in doubt, use the default custom protocol implementation.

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

Install the localhost plugin to get started.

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
npm run tauri add localhost
```

**npm**

```sh
yarn run tauri add localhost
```

**yarn**

```sh
pnpm tauri add localhost
```

**pnpm**

```sh
deno task tauri add localhost
```

**deno**

```sh
bun tauri add localhost
```

**bun**

```sh
cargo tauri add localhost
```

**cargo**

1.  Run the following command in the `src-tauri` folder to add the plugin to the project’s dependencies in `Cargo.toml`:
    
    ```sh
    cargo add tauri-plugin-localhost
    ```
    
2.  Modify `lib.rs` to initialize the plugin:
    
    _src-tauri/src/lib.rs_
    
    ```rust
    #[cfg_attr(mobile, tauri::mobile_entry_point)]
    pub fn run() {
        tauri::Builder::default()
            .plugin(tauri_plugin_localhost::Builder::new().build())
            .run(tauri::generate_context!())
            .expect("error while running tauri application");
    }
    ```
    

## Usage

The localhost plugin is available in Rust.

_src-tauri/src/lib.rs_

```rust
use tauri::{webview::WebviewWindowBuilder, WebviewUrl};


pub fn run() {
  let port: u16 = 9527;


  tauri::Builder::default()
      .plugin(tauri_plugin_localhost::Builder::new(port).build())
      .setup(move |app| {
          let url = format!("http://localhost:{}", port).parse().unwrap();
          WebviewWindowBuilder::new(app, "main".to_string(), WebviewUrl::External(url))
              .title("Localhost Example")
              .build()?;
          Ok(())
      })
      .run(tauri::generate_context!())
      .expect("error while running tauri application");
}
```
