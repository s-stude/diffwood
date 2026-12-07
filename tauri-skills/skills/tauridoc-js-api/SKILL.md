---
name: tauridoc-js-api
description: Reference for the Tauri v2 JavaScript/TypeScript package @tauri-apps/api (npm) and window.__TAURI__ global, from the official docs. Use when frontend code imports from @tauri-apps/api/core (invoke, Channel, Resource, convertFileSrc, isTauri, SERIALIZE_TO_IPC_FN, addPluginListener, checkPermissions, requestPermissions, transformCallback, InvokeArgs, InvokeOptions headers), @tauri-apps/api/event (listen, once, emit, emitTo, TauriEvent, EventTarget, UnlistenFn), @tauri-apps/api/app (getVersion, getName, getIdentifier, getTauriVersion, getBundleType, setTheme, show, hide, setDockVisibility, exit, onBackButtonPress, supportsMultipleWindows, data stores), @tauri-apps/api/path (appDataDir, appConfigDir, resourceDir, resolveResource, join, BaseDirectory, platform-specific dirs), @tauri-apps/api/image (Image.fromPath, fromBytes, new, image-png feature) or @tauri-apps/api/dpi (LogicalSize, PhysicalSize, LogicalPosition, PhysicalPosition, scale factor). Also core:app and core:path permissions.
---

# @tauri-apps/api: core, event, app, path, image, dpi

`@tauri-apps/api` is the frontend library through which the webview talks to the Tauri Core process. It is exposed per module (`@tauri-apps/api/core`, `/event`, `/app`, `/path`, `/image`, `/dpi`, plus `menu`, `tray`, `window`, `webview`, `webviewWindow`, `mocks`) or as one object (`import { event, window, path } from '@tauri-apps/api'`). Without a bundler, the same modules live on `window.__TAURI__` (e.g. `window.__TAURI__.core`), which requires `app.withGlobalTauri: true` in `tauri.conf.json`. Almost every function is async and ends in an IPC call, so each one is gated by a `core:*` permission; many are in default permission sets, some must be added to a capability.

## Related skills

- tauridoc-ipc: how to write the Rust commands, events and channels these APIs talk to (guides and patterns).
- tauridoc-window-ui: the `window`, `webview`, `webviewWindow`, `menu`, `tray` JS modules (not covered here).
- tauridoc-testing: the `mocks` module (`mockIPC`, `mockWindows`).
- tauridoc-security: capabilities and `core:*` permissions, asset protocol scope, CSP.
- tauridoc-resources: bundling resources resolved by `resolveResource`.
- tauridoc-plugin-development: plugin JS bindings built on `addPluginListener`, `checkPermissions`, `requestPermissions`.
- tauridoc-config: `app.withGlobalTauri`, `identifier`, `bundle.resources`.

## Module cheat sheet

### core ([references/reference/javascript/api/namespacecore.md](references/reference/javascript/api/namespacecore.md))

- `invoke<T>(cmd, args?, options?)`: call a Rust command; resolves/rejects with the backend response. `args` is `Record<string, unknown>` (JSON, keys become params) or a raw payload `ArrayBuffer | Uint8Array | number[]` sent as `application/octet-stream`, read in Rust through a single `tauri::ipc::Request` parameter. `options.headers` are readable via `Request::headers`. A command returning `tauri::ipc::Response` resolves to an `ArrayBuffer`.
- `Channel<T>`: pass as a command argument; Rust declares `tauri::ipc::Channel<T>` with the same name. Messages arrive in send order. Set `onmessage` (or pass it to the constructor) **before** invoking; earlier messages are not replayed. Raw bytes arrive as `ArrayBuffer` (`Channel<ArrayBuffer>`).
- `Resource`: handle (`rid`) to a Rust object in `resources_table`; not garbage collected, so call `close()` or use `await using` (sync `using` does not work). `Image`, `TrayIcon`, `Menu`, `Webview` are resources. `close()` uses `core:resources:allow-close` (default).
- `convertFileSrc(filePath, protocol = 'asset')`: turn a disk path into a webview URL. Requires `app.security.assetProtocol.enable`, a matching `scope`, and CSP allowing `asset: http://asset.localhost`.
- `isTauri()`: `true` inside a Tauri webview, `false` in a browser or unit tests.
- `SERIALIZE_TO_IPC_FN` (`'__TAURI_TO_IPC_KEY__'`): method key to control how a class serializes into invoke args.
- Plugin-author helpers: `addPluginListener(plugin, event, cb)` returns a `PluginListener` (call `unregister()`), `checkPermissions<T>(plugin)`, `requestPermissions<T>(plugin)` with `PermissionState` = `granted | denied | prompt | prompt-with-rationale`, `transformCallback`.

```typescript
import { invoke } from '@tauri-apps/api/core';
await invoke('login', { user: 'tauri', password: 'poiwe3h4r5ip3yrhtew9ty' });
```

### event ([references/reference/javascript/api/namespaceevent.md](references/reference/javascript/api/namespaceevent.md))

- `listen<T>(event, handler, options?)` and `once` return `Promise<UnlistenFn>`; handler gets `{ event, id, payload }`. `emit(event, payload?)` goes to all targets; `emitTo(target, event, payload?)` takes a label or an `EventTarget`.
- `EventTarget` kinds: `Any` (default for listen), `AnyLabel`, `App` (Rust `app.listen`), `Window`, `Webview`, `WebviewWindow`. A string `target` option means `{ kind: 'AnyLabel', label }`.
- Event names may only contain alphanumerics, `-`, `/`, `:`, `_`.
- `TauriEvent` holds built-in names (`tauri://resize`, `tauri://move`, `tauri://close-requested`, `tauri://destroyed`, `tauri://focus`, `tauri://blur`, `tauri://scale-change`, `tauri://theme-changed`, `tauri://drag-drop` / `drag-enter` / `drag-over` / `drag-leave`, `tauri://window-created`, `tauri://webview-created`, `tauri://suspended` / `resumed` on Android only). Prefer `Window.on*` helpers, which decode payloads.
- Listeners bound to a window/webview are removed when it is destroyed, but still call unlisten when your component unmounts or you navigate.
- Permissions `core:event:allow-listen`, `allow-unlisten`, `allow-emit`, `allow-emit-to` are all in the default `core:event:default`.

```typescript
import { listen } from '@tauri-apps/api/event';
const unlisten = await listen<string>('error', (event) => {
  console.log(`Got error, payload: ${event.payload}`);
});
```

### app ([references/reference/javascript/api/namespaceapp.md](references/reference/javascript/api/namespaceapp.md))

- Default (`core:app:default`) covers read-only calls: `getVersion`, `getName`, `getTauriVersion`, `getIdentifier`, `getBundleType` (returns `BundleType`: `nsis`, `msi`, `deb`, `rpm`, `appimage`, `app`), `supportsMultipleWindows`, and listener registration.
- Need explicit permissions: `defaultWindowIcon` (`core:app:allow-default-window-icon`), `exit(code)` (`core:app:allow-exit`, since 2.12, no process plugin needed; on Android the activity finishes and `code` is ignored), `hide`/`show` on macOS (`allow-app-hide`/`allow-app-show`), `setDockVisibility` on macOS (`allow-set-dock-visibility`), `setTheme(theme)` (`null` follows the system theme) (`allow-set-app-theme`, unsupported on iOS/Android), `fetchDataStoreIdentifiers`/`removeDataStore` on macOS/iOS (`allow-fetch-data-store-identifiers`, `allow-remove-data-store`; close webviews using the store first).
- `onBackButtonPress(handler)`: Android only; registering overrides default back navigation, use `payload.canGoBack`; `unregister()` restores it.
- `supportsMultipleWindows()`: always true on desktop, Android API 32+, iPadOS true / iPhone false.

### path ([references/reference/javascript/api/namespacepath.md](references/reference/javascript/api/namespacepath.md))

- App dirs are `${xDir}/${bundleIdentifier}` using the `identifier` from `tauri.conf.json`: `appDataDir`, `appConfigDir`, `appLocalDataDir`, `appCacheDir`; `appLogDir` is `${configDir}/${bundleIdentifier}/logs` on Linux/Windows and `~/Library/Logs/{bundleIdentifier}` on macOS.
- User/system dirs: `homeDir`, `dataDir`, `localDataDir`, `configDir`, `cacheDir`, `documentDir`, `downloadDir`, `desktopDir`, `pictureDir`, `videoDir`, `audioDir`, `publicDir`, `fontDir`, `templateDir`, `runtimeDir`, `executableDir`, `tempDir`, `resourceDir`. `BaseDirectory` enum mirrors them for plugin APIs (e.g. fs).
- Resources: `resolveResource('path')` uses the same syntax as `bundle > resources`. On Android `resourceDir` is the special `asset://localhost/` prefix (use with the fs plugin); macOS `${exe_dir}/../Resources`; Windows the exe dir; Linux `/usr/lib/${exe_name}` or inside the AppImage.
- Path helpers: `join`, `resolve`, `normalize`, `dirname`, `basename`, `extname`, `isAbsolute` (async), `sep()` and `delimiter()` (sync).
- Mobile: on Android `desktopDir`, `executableDir`, `fontDir`, `runtimeDir`, `templateDir` do not exist and others are app-private; on iOS everything is inside the sandbox and changes between installs, so resolve at runtime instead of persisting absolute paths.
- All in `core:path:default`, enabled by default.

```typescript
import { join, appDataDir } from '@tauri-apps/api/path';
const appDataDirPath = await appDataDir();
const path = await join(appDataDirPath, 'users', 'tauri', 'avatar.png');
```

### image ([references/reference/javascript/api/namespaceimage.md](references/reference/javascript/api/namespaceimage.md))

- `Image.fromPath(path)` / `Image.fromBytes(bytes)` decode PNG/ICO only and need the `tauri` crate features `image-png` and/or `image-ico`; `Image.new(rgba, width, height)` takes raw RGBA (`width * height * 4` bytes) and needs no feature. Methods: `rgba()`, `size()`, `close()`.
- `fromPath` resolves on the Rust side: pass a real disk path (path APIs, `resolveResource`), not a frontend asset URL.
- `JsImage` (`string | Uint8Array | ArrayBuffer | number[] | Image`) must go through `transformImage` before being placed in `invoke` args.

```toml
[dependencies]
tauri = { version = "2", features = ["image-png"] }
```

### dpi ([references/reference/javascript/api/namespacedpi.md](references/reference/javascript/api/namespacedpi.md))

- Window/webview APIs report **physical** pixels; browser APIs and window creation options use **logical** pixels (physical / scale factor). Convert with `toLogical(scaleFactor)` / `toPhysical(scaleFactor)`.
- `LogicalSize`, `PhysicalSize`, `LogicalPosition`, `PhysicalPosition`; `Size` and `Position` (since 2.1.0) wrap either and serialize straight into Rust `tauri::Size` / `tauri::Position` command arguments.

```typescript
import { getCurrentWindow } from '@tauri-apps/api/window';

const appWindow = getCurrentWindow();
const size = await appWindow.innerSize(); // PhysicalSize
const logical = size.toLogical(await appWindow.scaleFactor());
```

## Reference map

| File | Read it when |
| --- | --- |
| [references/reference/javascript/api.md](references/reference/javascript/api.md) | Package entry, namespace list, `window.__TAURI__` usage |
| [references/reference/javascript/api/namespacecore.md](references/reference/javascript/api/namespacecore.md) | `invoke`, `Channel`, `Resource`, `convertFileSrc`, raw payloads, plugin permission helpers. `grep -n '^### ' ...` lists every symbol |
| [references/reference/javascript/api/namespaceevent.md](references/reference/javascript/api/namespaceevent.md) | `listen`/`once`/`emit`/`emitTo` signatures, `TauriEvent` names, `EventTarget` |
| [references/reference/javascript/api/namespaceapp.md](references/reference/javascript/api/namespaceapp.md) | App metadata, theme, dock, exit, Android back button; required permission per function (grep `Requires the`) |
| [references/reference/javascript/api/namespacepath.md](references/reference/javascript/api/namespacepath.md) | Exact per-OS resolution of each dir function (1400 lines: `grep -n '^### ' references/reference/javascript/api/namespacepath.md`, then read that function's "Platform-specific" list; `BaseDirectory` numeric values near the top) |
| [references/reference/javascript/api/namespaceimage.md](references/reference/javascript/api/namespaceimage.md) | `Image` constructors, `JsImage`, `transformImage`, Cargo features |
| [references/reference/javascript/api/namespacedpi.md](references/reference/javascript/api/namespacedpi.md) | Constructors and conversions of size/position classes (930 lines: `grep -n '^### \|^##### ' references/reference/javascript/api/namespacedpi.md`) |

## Examples

- [examples/channel.ts](examples/channel.ts) and [examples/channel.rs](examples/channel.rs): minimal Channel round trip.
- [examples/raw-upload.rs](examples/raw-upload.rs): command receiving a raw `Uint8Array` invoke payload.
- [examples/resource-handle.ts](examples/resource-handle.ts): custom `Resource` subclass; [examples/tsconfig.disposable.json](examples/tsconfig.disposable.json) enables `await using` (older browsers also need `Symbol.asyncDispose ??= Symbol("Symbol.asyncDispose");`).
- [examples/convert-file-src.ts](examples/convert-file-src.ts) with [examples/asset-protocol.tauri.conf.json](examples/asset-protocol.tauri.conf.json): display a local file via the asset protocol.
- [examples/serialize-to-ipc.ts](examples/serialize-to-ipc.ts): custom IPC serialization for a Rust enum.
- [examples/plugin-permissions.ts](examples/plugin-permissions.ts): `requestPermissions` and `addPluginListener` for mobile plugins.
- [examples/android-back-button.ts](examples/android-back-button.ts): `onBackButtonPress` with `exit`.
- [examples/window-icon.ts](examples/window-icon.ts): load an `Image` and set it as the window icon.
