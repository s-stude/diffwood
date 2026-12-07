# Persisted Scope

Source: https://v2.tauri.app/plugin/persisted-scope/

[GitHub](https://github.com/tauri-apps/plugins-workspace/tree/v2/plugins/persisted-scope)[crates.io](https://crates.io/crates/tauri-plugin-persisted-scope)

API Reference:[](https://docs.rs/tauri-plugin-persisted-scope)

Save filesystem and asset scopes and restore them when the app is reopened.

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

Install the persisted-scope plugin to get started.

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
npm run tauri add persisted-scope
```

**npm**

```sh
yarn run tauri add persisted-scope
```

**yarn**

```sh
pnpm tauri add persisted-scope
```

**pnpm**

```sh
deno task tauri add persisted-scope
```

**deno**

```sh
bun tauri add persisted-scope
```

**bun**

```sh
cargo tauri add persisted-scope
```

**cargo**

1.  Run the following command in the `src-tauri` folder to add the plugin to the project’s dependencies in `Cargo.toml`:
    
    ```sh
    cargo add tauri-plugin-persisted-scope
    ```
    
2.  Modify `lib.rs` to initialize the plugin:
    
    _src-tauri/src/lib.rs_
    
    ```rust
    #[cfg_attr(mobile, tauri::mobile_entry_point)]
    pub fn run() {
        tauri::Builder::default()
            .plugin(tauri_plugin_persisted_scope::init())
            .run(tauri::generate_context!())
            .expect("error while running tauri application");
    }
    ```
    

> **Caution**
> 
> The `persisted-scope` plugin _must_ be registered and initialized after the `fs` plugin, as illustrated by the example below:
> 
> ```rs
> #[cfg_attr(mobile, tauri::mobile_entry_point)]
> pub fn run() {
>     tauri::Builder::default()
>         .plugin(tauri_plugin_fs::init()) // fs MUST BE before persisted scope!
>         .plugin(tauri_plugin_persisted_scope::init())
>         .run(tauri::generate_context!())
>         .expect("error while running tauri application");
> }
> ```
> 
> **Not doing so will result in the persisted scope not working!** You should also see a warning message upon launching your app in dev mode, similar to this:
> 
> ```plaintext
> Please make sure to register the `fs` plugin before the `persisted-scope` plugin!
> ```

## Usage

After setup the plugin will automatically save and restore filesystem and asset scopes.
