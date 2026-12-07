---
name: tauridoc-plugins-network
description: Tauri v2 networking plugins - http (tauri-plugin-http, @tauri-apps/plugin-http fetch, Rust reqwest re-export, URL allow/deny scope, unsafe-headers feature, proxy, connectTimeout, maxRedirections, acceptInvalidCerts), websocket (tauri-plugin-websocket, WebSocket.connect, addListener, send, disconnect), upload (tauri-plugin-upload, upload/download files with progress callbacks) and localhost (tauri-plugin-localhost, serve assets over http://localhost instead of the custom protocol). Use whenever a Tauri app needs to call a REST API, bypass browser CORS by fetching from Rust, open a WebSocket, upload or download files with progress, or serve the frontend from a localhost port - and when fixing errors like fetch rejected / denied access / url not allowed on the configured scope, or missing http:default, websocket:default, upload:default permissions.
---

# Tauri v2 network plugins

Tauri ships four official plugins for network I/O. `http` gives the frontend a `fetch` that is executed by the Rust side (reqwest) and restricted by a URL scope; `websocket` opens WebSocket connections through a Rust client; `upload` streams files between disk and an HTTP server with progress callbacks; `localhost` serves the app's assets from a real `http://localhost:<port>` server instead of the default custom protocol. All four follow the same pattern: add the crate, register it on `tauri::Builder`, install the JS guest bindings (except localhost, which is Rust-only), then grant permissions in a capability file. Every plugin requires Rust 1.77.2+.

## Related skills

- **tauridoc-security** - capabilities, permissions and scopes in depth (how `allow`/`deny` scope objects work, CSP for `connect-src`).
- **tauridoc-plugins-storage** - `fs` plugin and path handling for the file paths given to `upload`/`download`.
- **tauridoc-ipc** - custom commands/channels when you'd rather do networking in your own Rust command.
- **tauridoc-config** - `withGlobalTauri` (the `window.__TAURI__.*` globals) and window URLs.
- **tauridoc-plugin-development** - list of all official plugins, writing your own.

## Which plugin do I need?

| Need | Plugin | Documented support |
| --- | --- | --- |
| Call REST/JSON APIs from the frontend, avoid webview CORS limits, use a proxy or custom TLS settings | `http` (JS `fetch`) | Full on Windows, Linux, macOS, Android, iOS |
| Make HTTP requests from Rust code | `http` (`tauri_plugin_http::reqwest`) | same as above |
| Persistent bidirectional connection (chat, live updates) | `websocket` | Full on all five |
| Send a local file to a server / save a remote file to disk with progress | `upload` (`upload()` / `download()`) | Full on all five |
| Serve the frontend from `http://localhost:<port>` (e.g. a library that needs a real http origin) | `localhost` - security risk, prefer the default custom protocol | Full on Windows, Linux, macOS; No support on Android and iOS |

## Common setup pattern

Automatic (adds the crate, registers it, installs the npm package when there is one):

```sh
npm run tauri add http
```

Swap `http` for `websocket`, `upload` or `localhost`; other package managers: `yarn run tauri add`, `pnpm tauri add`, `deno task tauri add`, `bun tauri add`, `cargo tauri add`.

Manual: run `cargo add tauri-plugin-<name>` in `src-tauri`, register it in `src-tauri/src/lib.rs`, then `npm install @tauri-apps/plugin-<name>` (or `yarn add`, `pnpm add`, `deno add npm:...`, `bun add`). Finally add the permission to `src-tauri/capabilities/default.json` - all potentially dangerous commands are blocked by default.

```rust
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_http::init())
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
```

## http

- Crate `tauri-plugin-http`, npm `@tauri-apps/plugin-http`, `tauri add http`.
- Register: `.plugin(tauri_plugin_http::init())`.
- Default permission `http:default` = `allow-fetch`, `allow-fetch-cancel`, `allow-fetch-send`, `allow-fetch-read-body`, `allow-fetch-cancel-body`. It enables all fetch operations but **allows no origins** - you must add a URL scope, otherwise requests reject with denied access.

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

```javascript
import { fetch } from '@tauri-apps/plugin-http';

const response = await fetch('http://test.tauri.app/data.json', {
  method: 'GET',
});
console.log(response.status); // e.g. 200
console.log(response.statusText); // e.g. "OK"
```

Key facts:
- `fetch` mirrors the Web Fetch API; `init` is `RequestInit` plus `ClientOptions`: `connectTimeout` (ms), `maxRedirections` (0 = don't follow), `proxy` (`all`/`http`/`https`, each a URL or `{ url, basicAuth, noProxy }`), `danger` (`acceptInvalidCerts`, `acceptInvalidHostnames`, since 2.3.0).
- With the `scopeRedirects` plugin config enabled, every redirect must also match the scope or the request fails.
- Forbidden request headers (per the Fetch spec) are silently ignored unless you enable the `unsafe-headers` feature:

```toml
[dependencies]
tauri-plugin-http = { version = "2", features = ["unsafe-headers"] }
```

- In Rust, use the re-exported reqwest: `use tauri_plugin_http::reqwest;` then `reqwest::get(url).await` (see [examples/http-reqwest.rs](examples/http-reqwest.rs)).

## websocket

- Crate `tauri-plugin-websocket`, npm `@tauri-apps/plugin-websocket`, `tauri add websocket`.
- Register: `.plugin(tauri_plugin_websocket::init())`.
- Default permission `websocket:default` = `allow-connect`, `allow-send`.

```javascript
import WebSocket from '@tauri-apps/plugin-websocket';

const ws = await WebSocket.connect('ws://127.0.0.1:8080');

const removeListener = ws.addListener((msg) => {
  console.log('Received Message:', msg);
});

await ws.send('Hello World!');
```

Key facts:
- `WebSocket.connect(url, config?)` is static and async; `config` (`ConnectionConfig`) takes `headers`, `maxMessageSize` (default 64 MiB, or `"none"`), `maxFrameSize` (default 16 MiB, or `"none"`), `readBufferSize`/`writeBufferSize` (128 KiB), `maxWriteBufferSize`, `acceptUnmaskedFrames`.
- `send()` accepts a string, a `number[]`, or a typed `Message` (`{ type, data }` with type `Text`, `Binary`, `Ping`, `Pong`, `Close`).
- `addListener` returns an unsubscribe function; call `ws.disconnect()` to close.
- With `"withGlobalTauri": true` use `window.__TAURI__.websocket`.

## upload

- Crate `tauri-plugin-upload`, npm `@tauri-apps/plugin-upload`, `tauri add upload`.
- Register: `.plugin(tauri_plugin_upload::init())`.
- Default permission `upload:default` = `allow-upload`, `allow-download`.

```javascript
import { upload } from '@tauri-apps/plugin-upload';

upload(
  'https://example.com/file-upload',
  './path/to/my/file.txt',
  ({ progress, total }) =>
    console.log(`Uploaded ${progress} of ${total} bytes`), // a callback that will be called with the upload progress
  { 'Content-Type': 'text/plain' } // optional headers to send with the request
);
```

Key facts:
- `upload(url, filePath, progressHandler?, headers?, method?)` returns `Promise<string>`; `method` is an `HttpMethod`: `Post`, `Put` or `Patch`.
- `download(url, filePath, progressHandler?, headers?, body?)` writes the response to `filePath` and resolves to `void`.
- Global form: `window.__TAURI__.upload`.

## localhost

- Crate `tauri-plugin-localhost` only (no npm package, no permissions - Rust API), `tauri add localhost`.
- Register: `.plugin(tauri_plugin_localhost::Builder::new(port).build())` and point the window at `WebviewUrl::External("http://localhost:<port>")` - full code in [examples/localhost-lib.rs](examples/localhost-lib.rs).
- The docs warn it "brings considerable security risks"; only use it if you know you need an http origin, otherwise keep the default custom protocol.

## Troubleshooting

- `fetch` promise rejects even though `http:default` is present: the URL isn't in the `allow` scope (or matches `deny`). Add a glob URL entry.
- A forbidden request header is not sent: enable the `unsafe-headers` Cargo feature.
- A redirect fails: `scopeRedirects` requires the redirect target to be in scope too; or `maxRedirections` is 0.
- Command not allowed errors for websocket/upload: add `websocket:default` / `upload:default` (or the individual `allow-*` identifiers) to the capability used by that window.

## Reference map

| File | Read when |
| --- | --- |
| [references/plugin/http-client.md](references/plugin/http-client.md) | Installing http, scope config, `unsafe-headers`, Rust reqwest usage, full permission table |
| [references/reference/javascript/http.md](references/reference/javascript/http.md) | `fetch()` signature and `ClientOptions`, `Proxy`, `ProxyConfig`, `DangerousSettings` fields |
| [references/plugin/websocket.md](references/plugin/websocket.md) | Installing websocket, basic usage, capability file, permission table |
| [references/reference/javascript/websocket.md](references/reference/javascript/websocket.md) | `connect`/`send`/`addListener`/`disconnect`, `ConnectionConfig` buffer and size limits, `Message` types |
| [references/plugin/upload.md](references/plugin/upload.md) | Installing upload, upload/download usage, permission table |
| [references/reference/javascript/upload.md](references/reference/javascript/upload.md) | Exact `upload()` / `download()` parameters and `HttpMethod` enum |
| [references/plugin/localhost.md](references/plugin/localhost.md) | Installing localhost, security caution, serving a window from a localhost port |

## Examples

- [examples/http-capability.json](examples/http-capability.json) - `http:default` with allow/deny URL scope.
- [examples/http-fetch.ts](examples/http-fetch.ts) - GET request with the plugin `fetch` and JSON parsing.
- [examples/http-reqwest.rs](examples/http-reqwest.rs) - HTTP request from Rust via the reqwest re-export.
- [examples/websocket.ts](examples/websocket.ts) - connect, listen, send, unsubscribe, disconnect.
- [examples/websocket-capability.json](examples/websocket-capability.json) - capability granting `websocket:default` to the main window.
- [examples/upload-download.ts](examples/upload-download.ts) - upload and download with progress callbacks and headers.
- [examples/localhost-lib.rs](examples/localhost-lib.rs) - localhost plugin on port 9527 with a window pointing at it.
