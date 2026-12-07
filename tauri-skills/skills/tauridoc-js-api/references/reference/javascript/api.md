# @tauri-apps/api

Source: https://v2.tauri.app/reference/javascript/api/

The Tauri API allows you to interface with the backend layer.

This module exposes all other modules as an object where the key is the module name, and the value is the module exports.

## Examples

```typescript
import { event, window, path } from '@tauri-apps/api'
```

### Vanilla JS API

The above import syntax is for JavaScript/TypeScript with a bundler. If you’re using vanilla JavaScript, you can use the global `window.__TAURI__` object instead. It requires `app.withGlobalTauri` configuration option enabled.

```js
const { event, window: tauriWindow, path } = window.__TAURI__;
```

## Namespaces

-   [app](https://v2.tauri.app/reference/javascript/api/namespaceapp/)
-   [core](https://v2.tauri.app/reference/javascript/api/namespacecore/)
-   [dpi](https://v2.tauri.app/reference/javascript/api/namespacedpi/)
-   [event](https://v2.tauri.app/reference/javascript/api/namespaceevent/)
-   [image](https://v2.tauri.app/reference/javascript/api/namespaceimage/)
-   [menu](https://v2.tauri.app/reference/javascript/api/namespacemenu/)
-   [mocks](https://v2.tauri.app/reference/javascript/api/namespacemocks/)
-   [path](https://v2.tauri.app/reference/javascript/api/namespacepath/)
-   [tray](https://v2.tauri.app/reference/javascript/api/namespacetray/)
-   [webview](https://v2.tauri.app/reference/javascript/api/namespacewebview/)
-   [webviewWindow](https://v2.tauri.app/reference/javascript/api/namespacewebviewwindow/)
-   [window](https://v2.tauri.app/reference/javascript/api/namespacewindow/)
