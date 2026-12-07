---
name: tauridoc-plugins-desktop
description: Tauri v2 official app-integration plugins, mostly desktop - opener (openUrl, openPath, revealItemInDir, replaces shell.open), deep-link (custom URL schemes, onOpenUrl, getCurrent, register_all, Android App Links, iOS Universal Links, assetlinks.json, apple-app-site-association), file associations (bundle.fileAssociations, RunEvent::Opened on macOS/iOS/Android), single-instance (focus existing window, DBus in Snap/Flatpak), autostart (launch at login), global-shortcut (system-wide hotkeys), window-state (remember window size/position, StateFlags), positioner (moveWindow, tray-relative Position) and cli (clap arguments in tauri.conf.json, getMatches). Use this skill whenever a Tauri app must open links or files externally, handle myapp:// links or opened files, prevent a second instance, start on boot, register hotkeys, restore or place windows, or parse command line args - with tauri add commands, lib.rs setup, #[cfg(desktop)] registration and capability permissions.
---

# Tauri v2 desktop and app-integration plugins

These official plugins integrate a Tauri v2 app with the host OS shell: launching URLs and files in other apps (opener), being launched by URLs (deep-link) or by files (file associations), staying a single process (single-instance), starting at login (autostart), system-wide hotkeys (global-shortcut), persisting and positioning windows (window-state, positioner) and parsing the app's own command line (cli). Opener and deep-link also work on Android/iOS; single-instance, autostart, global-shortcut, window-state, positioner and cli are installed as desktop-only dependencies and registered under `#[cfg(desktop)]`. The general flow is always: add crate + npm package (or `tauri add <name>`), register in `src-tauri/src/lib.rs`, grant permissions in `src-tauri/capabilities/*.json`.

## Related skills

- `tauridoc-plugins-system` - shell (spawning processes), process (exit/relaunch), dialog, notification, os, clipboard, log.
- `tauridoc-window-ui` - windows, system tray (`TrayIconBuilder`), menus; pairs with positioner and window-state.
- `tauridoc-security` - capabilities, permission scopes (`allow` objects for opener paths/URLs).
- `tauridoc-config` - `tauri.conf.json` keys such as `plugins`, `bundle.fileAssociations`, `identifier`.
- `tauridoc-distribute` - installers, Snap and Flatpak manifests, AppImage (deep links require installation).
- `tauridoc-ipc` - commands, managed state and events used by the file association handler.
- `tauridoc-plugins-mobile` - mobile-only hardware plugins.
- `tauridoc-plugin-development` - writing your own plugin.

## Selection guide

| Need | Plugin | Documented support (Windows / Linux / macOS / Android / iOS) |
| --- | --- | --- |
| Open a URL/file in the default or a named app; reveal in Finder/Explorer | opener | Full / Full / Full / Partial / Partial - mobile only allows opening URLs via `open` |
| App opens from `myapp://...` or verified https links | deep-link | Full / Full / Partial / Partial / Partial - on macOS and mobile deep links must be registered in config; no runtime registration |
| App opens files of a given type (double-click, share sheet) | `bundle.fileAssociations` + `RunEvent::Opened` | event on macOS, iOS, Android (not a plugin) |
| Only one running instance; forward args/deep links to it | single-instance | Full / Full / Full / No / No |
| Launch at system startup | autostart | Full / Full / Full / No / No |
| Hotkey that works when the app is not focused | global-shortcut | Full / Full / Full / No / No |
| Remember window size/position/maximized across launches | window-state | Full / Full / Full / No / No |
| Put window at TopRight, Center, or next to the tray icon | positioner | Full / Full / Full / No / No |
| `./app run --debug`, positional/named/flag args | cli | Full / Full / Full / No / No |

Levels come from each plugin page's "Supported Platforms" table. For the plugins with no mobile support the docs install the crate with `--target 'cfg(any(target_os = "macos", windows, target_os = "linux"))'` and register it inside `#[cfg(desktop)]`.

## Common setup pattern

```sh
npm run tauri add opener
```

Other `tauri add` names: `deep-link`, `single-instance`, `autostart`, `global-shortcut`, `window-state`, `positioner`, `cli` (also `yarn run tauri add`, `pnpm tauri add`, `deno task tauri add`, `bun tauri add`, `cargo tauri add`). All require Rust 1.77.2+.

Desktop-only plugins are registered from `setup` behind `#[cfg(desktop)]`:

```rust
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            #[cfg(desktop)]
            app.handle().plugin(tauri_plugin_window_state::Builder::default().build());
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
```

## Plugin quick reference

### opener - open URLs and files, reveal in folder

- Install: `cargo add tauri-plugin-opener`, `npm install @tauri-apps/plugin-opener`, `tauri add opener`.
- Register: `.plugin(tauri_plugin_opener::init())`.
- Default permission `opener:default` = `allow-open-url`, `allow-reveal-item-in-dir`, `allow-default-urls` (`mailto:`, `tel:`, `http(s)://`). `openPath` needs `opener:allow-open-path` with a `path` scope; other URL schemes need an `opener:allow-open-url` `url` scope. Scopes use glob syntax.
- Platforms: Full support on Windows/Linux/macOS; Partial on Android/iOS (only opening URLs via `open`). `revealItemInDir` unsupported on mobile. On mobile `openUrl(url, 'inAppBrowser')` opens an in-app browser.

```javascript
import { openPath, openUrl } from '@tauri-apps/plugin-opener';
await openPath('/path/to/file');
await openUrl('https://tauri.app');
```

```rust
use tauri_plugin_opener::OpenerExt;
app.opener().open_url("https://tauri.app", None::<&str>);
```

### deep-link - handle custom schemes and app/universal links

- Install: `cargo add tauri-plugin-deep-link@2.0.0`, `npm install @tauri-apps/plugin-deep-link`, `tauri add deep-link`.
- Register: `.plugin(tauri_plugin_deep_link::init())`.
- Default permission `deep-link:default` = `allow-get-current`. Also `allow-register`, `allow-unregister`, `allow-is-registered`. Add `core:event:default` to listen to the deep-link event.
- Config in `tauri.conf.json > plugins > deep-link`: `mobile` array (`scheme`, `host`, `pathPrefix`, `appLink`) and `desktop.schemes`.
- Listen: JS `getCurrent()` at startup + `onOpenUrl(urls => ..)`; Rust `app.deep_link().get_current()` and `app.deep_link().on_open_url(|event| event.urls())` via `DeepLinkExt`. Events carry a list of URLs (usually one).
- Android App Links need `https://<host>/.well-known/assetlinks.json` (package name = `identifier` with `-` replaced by `_`, SHA256 cert fingerprints). iOS Universal Links need `.well-known/apple-app-site-association` served over HTTPS as `application/json`, using `bundle > iOS > developmentTeam` (or `TAURI_APPLE_DEVELOPMENT_TEAM`). Custom schemes (`"appLink": false`) need no server.
- Linux and Windows deliver the link as a CLI argument to a **new process**: combine with single-instance (`features = ["deep-link"]`), and `onOpenUrl` is unsupported there without it. Validate URLs yourself; users can pass fake links as arguments.
- Runtime registration: `app.deep_link().register("my-app")` on Linux/Windows only; `register_all()` registers configured schemes for dev and AppImage. macOS cannot register at runtime - test with the bundled app installed in `/Applications`.
- Trigger for testing: Windows `start <scheme>://url`, Linux `xdg-open <scheme>://url`, iOS simulator `xcrun simctl openurl booted https://<host>/path`, Android `adb shell am start -a android.intent.action.VIEW -d https://<host>/path <bundle-identifier>`.

### file associations (mobile and macOS)

Declare types under `bundle.fileAssociations` (`ext`, `mimeType`, `role`, `rank`, `name`, `exportedType`, `androidIntentActionFilters`). The CLI generates Android intent filters and iOS `CFBundleDocumentTypes`/`UTExportedTypeDeclarations`. Custom extensions need an `exportedType` with a reverse-DNS `identifier` and `conformsTo` (e.g. `public.data`). Handle `tauri::RunEvent::Opened { urls }` in `.run(|app, event| ..)`: store URLs in managed state for cold start and emit an event for warm opens (see examples).

### single-instance - one app process

- Install: `cargo add tauri-plugin-single-instance --target 'cfg(any(target_os = "macos", windows, target_os = "linux"))'`, `tauri add single-instance`. No npm package, no JS API, **no capability permissions needed**.
- Register first, before other plugins: `tauri_plugin_single_instance::init(|app, args, cwd| { .. })`. The closure runs when a second instance starts (and is closed); by default nothing else happens, so focus the main window yourself.
- Linux uses DBus service `org.{id}.SingleInstance` where `{id}` is `identifier` with `.` and `-` replaced by `_`. Snap needs a dbus slot + plug; Flatpak needs `--talk-name` and `--own-name` finish args (see examples).

```rust
.plugin(tauri_plugin_single_instance::init(|app, args, cwd| {
  // Write your code here...
}))
```

### autostart - launch at login

- Install: `cargo add tauri-plugin-autostart --target 'cfg(any(target_os = "macos", windows, target_os = "linux"))'`, `npm install @tauri-apps/plugin-autostart`, `tauri add autostart`.
- Register: `tauri_plugin_autostart::init(tauri_plugin_autostart::MacosLauncher::LaunchAgent, Some(vec!["--flag1", "--flag2"]))` inside `#[cfg(desktop)]`; the vec holds args passed to your app at startup.
- Default permission `autostart:default` = `allow-enable`, `allow-disable`, `allow-is-enabled`.
- JS `enable()`, `disable()`, `isEnabled()`; Rust `app.autolaunch()` via `ManagerExt`.

### global-shortcut - system-wide hotkeys

- Install: `cargo add tauri-plugin-global-shortcut --target 'cfg(any(target_os = "macos", windows, target_os = "linux"))'`, `npm install @tauri-apps/plugin-global-shortcut`, `tauri add global-shortcut`.
- Register: `tauri_plugin_global_shortcut::Builder::new().build()` (add `.with_handler(..)` for Rust handling).
- Default permission: **none**. Grant `global-shortcut:allow-register`, `allow-unregister`, `allow-is-registered` (and `allow-register-all`, `allow-unregister-all` as needed).
- A shortcut already taken by another app will not trigger; `isRegistered` only reports this app's registrations. Handlers receive `{ id, shortcut, state }` with `state` `Pressed` or `Released` - check `event.state === "Pressed"` to react only on press.

```javascript
import { register } from '@tauri-apps/plugin-global-shortcut';
await register('CommandOrControl+Shift+C', () => {
  console.log('Shortcut triggered');
});
```

### window-state - persist window geometry

- Install: `cargo add tauri-plugin-window-state --target 'cfg(any(target_os = "macos", windows, target_os = "linux"))'`, `npm install @tauri-apps/plugin-window-state`, `tauri add window-state`.
- Register: `tauri_plugin_window_state::Builder::default().build()`.
- Default permission `window-state:default` = `allow-filename`, `allow-restore-state`, `allow-save-window-state`.
- Works automatically once registered: all windows save on close and restore on launch. Create windows with `visible: false` to avoid a flash; the plugin shows them after restoring.
- Manual: JS `saveWindowState(StateFlags.ALL)`, `restoreStateCurrent(StateFlags.ALL)`, `restoreState(label, flags)`, `filename()`; Rust `app.save_window_state(StateFlags::all())` (`AppHandleExt`), `window.restore_state(StateFlags::all())` (`WindowExt`). Flags: `SIZE`, `POSITION`, `MAXIMIZED`, `VISIBLE`, `DECORATIONS`, `FULLSCREEN`, `ALL`.

### positioner - move windows to well-known places

- Install: `cargo add tauri-plugin-positioner --target 'cfg(any(target_os = "macos", windows, target_os = "linux"))'`, `npm install @tauri-apps/plugin-positioner`, `tauri add positioner`.
- Register: `tauri_plugin_positioner::init()`. Rust-only use needs just the dependency.
- Default permission `positioner:default` = `allow-move-window`, `allow-move-window-constrained`, `allow-set-tray-icon-state`.
- Tray positions (`TrayLeft`, `TrayCenter`, `TrayBottomRight`, ...) need the `tray-icon` cargo feature and `tauri_plugin_positioner::on_tray_event` in `on_tray_icon_event` (or `handleIconState` in JS). `moveWindowConstrained` keeps tray-positioned windows on screen.

```javascript
import { moveWindow, Position } from '@tauri-apps/plugin-positioner';
moveWindow(Position.TopRight);
```

### cli - parse the app's command line

- Install: `cargo add tauri-plugin-cli --target 'cfg(any(target_os = "macos", windows, target_os = "linux"))'`, `npm install @tauri-apps/plugin-cli`, `tauri add cli`.
- Register: `tauri_plugin_cli::init()`.
- Default permission `cli:default` = `allow-cli-matches`.
- Define the interface under `tauri.conf.json > plugins > cli`: `description`, `longDescription`, `args` (`name`, `short`, `index` for positional, `takesValue`, `multiple`, `possibleValues`), `subcommands`. Built on clap.
- Read with JS `getMatches()` (`{ args, subcommand }`, each arg `{ value, occurrences }`) or Rust `app.cli().matches()` via `CliExt`. Flags give `value: true` and an occurrence count (`-vvv` = 3).

## Gotchas

- Register single-instance before every other plugin, and on desktop only.
- Deep links are only triggered for installed apps on desktop; use `register_all()` on Linux/Windows during development.
- Moving an AppImage invalidates runtime-registered deep links (absolute executable path).
- global-shortcut has no default permission set; add the `global-shortcut:allow-*` identifiers explicitly.
- window-state restoring happens after creation - hide windows initially to avoid flicker.

## Reference map

- [references/plugin/opener.md](references/plugin/opener.md) - opener setup, JS/Rust usage, path and URL scope examples, permission table.
- [references/plugin/deep-linking.md](references/plugin/deep-linking.md) - Android/iOS link verification files, desktop + single-instance integration, config examples, listening, runtime registration, testing commands (546 lines; `grep -n '^##' references/plugin/deep-linking.md`).
- [references/learn/mobile-file-associations.md](references/learn/mobile-file-associations.md) - `bundle.fileAssociations` options, custom exported types, handling `RunEvent::Opened` in Rust and JS.
- [references/plugin/single-instance.md](references/plugin/single-instance.md) - init closure, focusing the existing window, Snap/Flatpak DBus setup.
- [references/plugin/autostart.md](references/plugin/autostart.md) - `MacosLauncher`, launch args, enable/disable/isEnabled in JS and Rust.
- [references/plugin/global-shortcut.md](references/plugin/global-shortcut.md) - Rust `Shortcut`/`Modifiers`/`Code` handler, JS register, permissions.
- [references/plugin/window-state.md](references/plugin/window-state.md) - automatic behaviour, manual save/restore, permissions.
- [references/plugin/positioner.md](references/plugin/positioner.md) - setup, `tray-icon` feature and tray event wiring, `moveWindow`.
- [references/plugin/cli.md](references/plugin/cli.md) - base config, positional/named/flag args, subcommands, reading matches.
- [references/reference/javascript/opener.md](references/reference/javascript/opener.md) - `openPath`, `openUrl` (incl. `inAppBrowser`), `revealItemInDir` signatures.
- [references/reference/javascript/deep-link.md](references/reference/javascript/deep-link.md) - `getCurrent`, `onOpenUrl`, `register`, `unregister`, `isRegistered` with per-platform support notes.
- [references/reference/javascript/autostart.md](references/reference/javascript/autostart.md) - `enable`, `disable`, `isEnabled`.
- [references/reference/javascript/global-shortcut.md](references/reference/javascript/global-shortcut.md) - `register`, `unregister`, `unregisterAll`, `isRegistered`, `ShortcutEvent`.
- [references/reference/javascript/window-state.md](references/reference/javascript/window-state.md) - `StateFlags` values, `saveWindowState`, `restoreState`, `restoreStateCurrent`, `filename`.
- [references/reference/javascript/positioner.md](references/reference/javascript/positioner.md) - `Position` enum, `moveWindow`, `moveWindowConstrained`, `handleIconState`.
- [references/reference/javascript/cli.md](references/reference/javascript/cli.md) - `getMatches`, `CliMatches`, `ArgMatch`, `SubcommandMatch`.

## Examples

- [examples/opener-capability.json](examples/opener-capability.json) - scoped `opener:allow-open-path` and `opener:allow-open-url` permissions.
- [examples/opener.ts](examples/opener.ts) - open paths/URLs with default or named apps, reveal items in the file explorer.
- [examples/deep-link-config.json](examples/deep-link-config.json) - `plugins.deep-link` with a mobile custom scheme, a verified app link and desktop schemes.
- [examples/deep-link.rs](examples/deep-link.rs) - Rust `register_all`, `get_current` and `on_open_url`.
- [examples/deep-link.ts](examples/deep-link.ts) - JS `getCurrent` and `onOpenUrl`.
- [examples/deep-link-single-instance.rs](examples/deep-link-single-instance.rs) - single-instance with the `deep-link` feature registered before deep-link.
- [examples/assetlinks.json](examples/assetlinks.json) - Android App Links `.well-known/assetlinks.json` template.
- [examples/apple-app-site-association.json](examples/apple-app-site-association.json) - iOS Universal Links association file.
- [examples/file-associations.json](examples/file-associations.json) - `bundle.fileAssociations` with a standard and a custom exported type.
- [examples/file-associations.rs](examples/file-associations.rs) - store and emit URLs from `RunEvent::Opened`.
- [examples/file-associations.ts](examples/file-associations.ts) - frontend cold-start `invoke` plus warm `listen`.
- [examples/single-instance-focus.rs](examples/single-instance-focus.rs) - focus the main window when a second instance starts.
- [examples/snapcraft-single-instance.yml](examples/snapcraft-single-instance.yml) - Snap dbus slot/plug for single-instance.
- [examples/flatpak-single-instance.yml](examples/flatpak-single-instance.yml) - Flatpak finish-args for single-instance.
- [examples/autostart.rs](examples/autostart.rs) - register autostart and use the autolaunch manager.
- [examples/global-shortcut.rs](examples/global-shortcut.rs) - Ctrl+N shortcut with pressed/released handling in Rust.
- [examples/global-shortcut.ts](examples/global-shortcut.ts) - register single/multiple hotkeys and unregister from JS.
- [examples/positioner-tray.rs](examples/positioner-tray.rs) - tray event wiring for tray-relative positions.
- [examples/cli-config.json](examples/cli-config.json) - `plugins.cli` with flag, positional, named args and a subcommand.
- [examples/cli-matches.ts](examples/cli-matches.ts) - reading subcommand matches in JS.
