# HTTP Client

Source: https://v2.tauri.app/plugin/http-client/

[GitHub](https://github.com/tauri-apps/plugins-workspace/tree/v2/plugins/http)[npm](https://www.npmx.dev/package/@tauri-apps/plugin-http)[crates.io](https://crates.io/crates/tauri-plugin-http)

API Reference:[JavaScript API Reference](https://v2.tauri.app/reference/javascript/http/)[](https://docs.rs/tauri-plugin-http)

Make HTTP requests with the http plugin.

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

Install the http plugin to get started.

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
npm run tauri add http
```

**npm**

```sh
yarn run tauri add http
```

**yarn**

```sh
pnpm tauri add http
```

**pnpm**

```sh
deno task tauri add http
```

**deno**

```sh
bun tauri add http
```

**bun**

```sh
cargo tauri add http
```

**cargo**

1.  Run the following command in the `src-tauri` folder to add the plugin to the project’s dependencies in `Cargo.toml`:
    
    ```sh
    cargo add tauri-plugin-http
    ```
    
2.  Modify `lib.rs` to initialize the plugin:
    
    _src-tauri/src/lib.rs_
    
    ```rust
    #[cfg_attr(mobile, tauri::mobile_entry_point)]
    pub fn run() {
        tauri::Builder::default()
            .plugin(tauri_plugin_http::init())
            .run(tauri::generate_context!())
            .expect("error while running tauri application");
    }
    ```
    
3.  If you’d like to make http requests in JavaScript then install the npm package as well:
    
    **npm**
    
    **yarn**
    
    **pnpm**
    
    **deno**
    
    **bun**
    

**npm**

```sh
npm install @tauri-apps/plugin-http
```

**yarn**

```sh
yarn add @tauri-apps/plugin-http
```

**pnpm**

```sh
pnpm add @tauri-apps/plugin-http
```

**deno**

```sh
deno add npm:@tauri-apps/plugin-http
```

**bun**

```sh
bun add @tauri-apps/plugin-http
```

## Usage

The HTTP plugin is available in both Rust as a [reqwest](https://docs.rs/reqwest/) re-export and JavaScript.

### JavaScript

1.  Configure the allowed URLs
    
    _src-tauri/capabilities/default.json_
    
    ```json
    {
      "permissions": [
        {
          "identifier": "http:default",
          "allow": [{ "url": "https://*.tauri.app" }],
          "deny": [{ "url": "https://private.tauri.app" }]
        }
      ]
    }
    ```
    
    For more information, please see the documentation for [Permissions Overview](https://v2.tauri.app/security/permissions/)
    
2.  Send a request
    
    The `fetch` method tries to be as close and compliant to the [`fetch` Web API](https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API) as possible.
    
    ```javascript
    import { fetch } from '@tauri-apps/plugin-http';
    
    
    // Send a GET request
    const response = await fetch('http://test.tauri.app/data.json', {
      method: 'GET',
    });
    console.log(response.status); // e.g. 200
    console.log(response.statusText); // e.g. "OK"
    ```
    
    > **Note**
    > 
    > [Forbidden request headers](https://fetch.spec.whatwg.org/#terminology-headers) are ignored by default. To use them you must enable the `unsafe-headers` feature flag:
    > 
    > _src-tauri/Cargo.toml_
    > 
    > ```toml
    > [dependencies]
    > tauri-plugin-http = { version = "2", features = ["unsafe-headers"] }
    > ```
    

### Rust

In Rust you can utilize the `reqwest` crate re-exported by the plugin. For more details refer to [reqwest docs](https://docs.rs/reqwest/).

```rust
use tauri_plugin_http::reqwest;


let res = reqwest::get("http://my.api.host/data.json").await;
println!("{:?}", res.status()); // e.g. 200
println!("{:?}", res.text().await); // e.g Ok("{ Content }")
```

## [Default Permission](https://v2.tauri.app/plugin/http-client/#default-permission)

This permission set configures what kind of fetch operations are available from the http plugin.

This enables all fetch operations but does not allow explicitly any origins to be fetched. This needs to be manually configured before usage.

#### [Granted Permissions](https://v2.tauri.app/plugin/http-client/#granted-permissions)

All fetch operations are enabled.

#### This default permission set includes the following:

-   `allow-fetch`
-   `allow-fetch-cancel`
-   `allow-fetch-send`
-   `allow-fetch-read-body`
-   `allow-fetch-cancel-body`

## Permission Table

| Identifier | Description |
| --- | --- |
| `http:allow-fetch` | Enables the fetch command without any pre-configured scope. |
| `http:deny-fetch` | Denies the fetch command without any pre-configured scope. |
| `http:allow-fetch-cancel` | Enables the fetch\_cancel command without any pre-configured scope. |
| `http:deny-fetch-cancel` | Denies the fetch\_cancel command without any pre-configured scope. |
| `http:allow-fetch-cancel-body` | Enables the fetch\_cancel\_body command without any pre-configured scope. |
| `http:deny-fetch-cancel-body` | Denies the fetch\_cancel\_body command without any pre-configured scope. |
| `http:allow-fetch-read-body` | Enables the fetch\_read\_body command without any pre-configured scope. |
| `http:deny-fetch-read-body` | Denies the fetch\_read\_body command without any pre-configured scope. |
| `http:allow-fetch-send` | Enables the fetch\_send command without any pre-configured scope. |
| `http:deny-fetch-send` | Denies the fetch\_send command without any pre-configured scope. |
