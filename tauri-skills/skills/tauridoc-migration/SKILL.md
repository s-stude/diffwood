---
name: tauridoc-migration
description: Upgrading apps to Tauri v2 from Tauri 1.x or 2.0 beta. Covers the tauri migrate CLI command, preparing for mobile (crate-type staticlib cdylib rlib, lib.rs with tauri::mobile_entry_point, app_lib::run), tauri.conf.json renames (tauri to app, distDir to frontendDist, devPath to devUrl, allowlist removed, systemTray to trayIcon, fileDropEnabled to dragDropEnabled, mainBinaryName, createUpdaterArtifacts v1Compatible), allowlist to capabilities and core:default permissions, @tauri-apps/api/tauri to @tauri-apps/api/core, removed api modules moved to plugins (fs, dialog, http, shell, clipboard-manager, notification, os, process, cli, global-shortcut, updater), Window to WebviewWindow, get_webview_window, menu/tray (MenuBuilder, TrayIconBuilder), event emit_to/listen_any, renamed env vars (TAURI_SIGNING_PRIVATE_KEY, TAURI_ENV_PLATFORM), TAURI_DEV_HOST instead of internal-ip, http://tauri.localhost, lost localStorage on Windows. Use for any v1-to-v2 port or upgrade error.
---

# Migrating to Tauri v2

Tauri 2.0 reorganized much of v1: config keys moved (`tauri` became `app`, `build.distDir` became `frontendDist`), the allowlist was replaced by an ACL of capabilities and permissions, most `tauri::api` / `@tauri-apps/api` modules moved into separate plugins, `Window` became `WebviewWindow`, menus and tray were rewritten, the event system became target-based, and CLI environment variables were renamed. Projects on the 2.0 betas have a smaller set of breaking changes (`core:` permission prefixes and the dev server network model). The `tauri migrate` CLI command automates most of it, but the full guide must still be read.

## Related skills

- **tauridoc-security** - capabilities, permissions, scopes (the allowlist replacement).
- **tauridoc-config** - the full v2 `tauri.conf.json` reference.
- **tauridoc-cli** - `tauri migrate` and the v2 environment variable list.
- **tauridoc-ipc** - v2 events (`emit_to`, targets), channels, commands.
- **tauridoc-window-ui** - v2 menus, tray, multiwindow, window APIs.
- **tauridoc-updater** - updater plugin setup, `createUpdaterArtifacts`, signing keys.
- **tauridoc-plugins-storage**, **tauridoc-plugins-network**, **tauridoc-plugins-system**, **tauridoc-plugins-desktop** - the plugins that replaced v1 APIs (fs, http, shell, dialog, clipboard, notification, os, process, cli, global-shortcut).
- **tauridoc-resources** - sidecars and bundled resources in v2.
- **tauridoc-frontend** - current per-framework dev server config.

## Workflow: Tauri 1.x to 2.0

Read [references/start/migrate/from-tauri-1.md](references/start/migrate/from-tauri-1.md) in full - the docs explicitly say the migrate command is not a substitute for the guide.

1. **Prepare for mobile** (needed if you target Android/iOS): append the `[lib]` block to `src-tauri/Cargo.toml` ([examples/Cargo.lib.toml](examples/Cargo.lib.toml)), rename `src/main.rs` to `src/lib.rs`, turn `main` into `pub fn run()` with `#[cfg_attr(mobile, tauri::mobile_entry_point)]` ([examples/lib.rs](examples/lib.rs)), and recreate `main.rs` calling `app_lib::run()` ([examples/main.rs](examples/main.rs)).
2. **Run the migrate command**:

```sh
npm install @tauri-apps/cli@latest
npm run tauri migrate
```

   yarn: `yarn upgrade @tauri-apps/cli@latest` + `yarn tauri migrate`; pnpm: `pnpm update @tauri-apps/cli@latest` + `pnpm tauri migrate`; cargo: `cargo install tauri-cli --version "^2.0.0" --locked` + `cargo tauri migrate`. It also converts the v1 allowlist into a capability file in `src-tauri/capabilities`.
3. **Review config renames**, **Rust API changes**, **JS API changes** and **env vars** using the tables below.
4. **Replace removed APIs with plugins**: for each plugin add the Cargo crate, register it with `.plugin(...)`, add the npm package, update imports, and grant permissions in a capability file.
5. **Updater users**: the built-in update dialog is gone - call `check()` / `downloadAndInstall()` yourself ([examples/updater-check.js](examples/updater-check.js)) or users stop getting updates; set `bundle > createUpdaterArtifacts` (`v1Compatible` if v1 builds are already in the wild).
6. **Windows data**: production origin changed from `https://tauri.localhost` to `http://tauri.localhost`, which resets IndexedDB, LocalStorage and cookies unless v1 used `dangerousUseHttpScheme`. Set `app > windows > useHttpsScheme: true` (or `WebviewWindowBuilder::use_https_scheme`) to keep them.

## Workflow: 2.0 beta to 2.0

Read [references/start/migrate/from-tauri-2-beta.md](references/start/migrate/from-tauri-2-beta.md). Run the same `tauri migrate` command, then:

- **Core permissions** now carry a `core:` prefix (`path:default` becomes `core:path:default`, likewise `event`, `window`, `app`, `image`, `resources`, `menu`, `tray`). Or replace them all with the new set:

```json
"permissions": [
    "core:default"
]
```

- **Dev server**: the built-in mobile dev server no longer exposes itself network-wide; it tunnels to the device. Stop checking `TAURI_ENV_PLATFORM` for `android|ios` and stop using the `internal-ip` package; bind to `TAURI_DEV_HOST` instead ([examples/vite.config.2.0.js](examples/vite.config.2.0.js)). Physical iOS devices still use the public address by default; to use the TUN address open Xcode, connect the device, then run `tauri ios dev --force-ip-prompt` and pick the address ending in `::2`.

## tauri.conf.json changes (v1 to v2)

| v1 | v2 |
| --- | --- |
| `package > productName`, `package > version` | top-level `productName`, `version`; `package` removed |
| binary auto-renamed to productName | add top-level `mainBinaryName` matching `productName` |
| `tauri` | `app` |
| `tauri > allowlist` | removed; use capabilities |
| `tauri > allowlist > protocol > assetScope` | `app > security > assetProtocol > scope` |
| `tauri > cli` | `plugins > cli` |
| `tauri > windows > fileDropEnabled` | `app > windows > dragDropEnabled` |
| `tauri > updater` | `plugins > updater` (`active` and `dialog` removed) |
| (new) | `bundle > createUpdaterArtifacts` (required for updater) |
| `tauri > systemTray` | `app > trayIcon` |
| `tauri > pattern` | `app > security > pattern` |
| `tauri > bundle` | top-level `bundle`; `identifier` moves to top level |
| `tauri > bundle > dmg` / `deb` / `appimage` | `bundle > macOS > dmg`, `bundle > linux > deb`, `bundle > linux > appimage` |
| `macOS > license`, `wix > license`, `nsis > license` | `bundle > licenseFile` |
| `bundle > windows > webviewFixedRuntimePath` | `bundle > windows > webviewInstallMode` |
| `build > withGlobalTauri` | `app > withGlobalTauri` |
| `build > distDir` | `build > frontendDist` |
| `build > devPath` | `build > devUrl` |

Cargo features: removed `reqwest-client`, `reqwest-native-tls-vendored` (use `native-tls-vendored`), `process-command-api` and `shell-open-api` (shell plugin), `windows7-compat` (notification plugin), `updater` (plugin), `linux-protocol-headers` (now default); `system-tray` renamed `tray-icon`; new `linux-protocol-body` (webkit2gtk 2.40).

## Rust API changes

- `tauri::api` removed. `api::file` -> `std::fs`; `api::version` -> `semver` crate; `api::ipc` -> `tauri::ipc` (see `tauri::ipc::Channel`); `api::process::current_binary` / `restart` -> `tauri::process`.
- `api::path` and `PathResolver` -> `tauri::Manager::path` ([examples/path-resolver.rs](examples/path-resolver.rs)).
- Plugins replace: `api::dialog` (dialog), `api::http` (http, re-exports reqwest), `api::process::Command` / `api::shell` / `Manager::shell_scope` (shell, see [examples/shell-spawn.rs](examples/shell-spawn.rs)), `clipboard_manager` (clipboard-manager), `get_cli_matches` (cli), `global_shortcut_manager` (global-shortcut), `updater` module (updater), notification, os.
- `Manager::fs_scope` -> `tauri_plugin_fs::FsExt`. `scope::IpcScope` -> `scope::ipc::Scope`; `scope::FsScope`/`GlobPattern`/`FsScopeEvent` -> `scope::fs::Scope`/`Pattern`/`Event`. `RemoteDomainAccessScope::enable_tauri_api` -> `add_plugin` per core plugin.
- `Plugin::PluginApi` gets the plugin config as second argument; `Plugin::setup_with_config` removed. `Env.args` -> `Env.args_os`.
- `Window` -> `WebviewWindow`, `WindowBuilder` -> `WebviewWindowBuilder`, `WindowUrl` -> `WebviewUrl`, `Manager::get_window` -> `get_webview_window`, `parent_window` -> `parent_raw` (multiwebview itself is behind the `unstable` feature).
- Menus: `tauri::menu` (muda) with `MenuBuilder`, `MenuItemBuilder`, `SubmenuBuilder`, `PredefinedMenuItem`, `CheckMenuItemBuilder`; builders take a Manager (`App`, `AppHandle`, `WebviewWindow`); `Builder::menu` takes a closure; `Builder::on_menu_event` -> `App/AppHandle::on_menu_event` ([examples/menu-events.rs](examples/menu-events.rs)). Menu events are bound to items, so shared items fire every listener.
- Tray: `SystemTray*` -> `tauri::tray::TrayIconBuilder` with `on_menu_event` and `on_tray_icon_event`; tray menus use `tauri::menu::Menu`/`Submenu`/`PredefinedMenuItem` ([examples/tray-icon.rs](examples/tray-icon.rs)).
- Events: `emit` goes to all listeners; new `emit_to`/`emitTo` for a target; `emit_filter` filters by `EventTarget`; `listen_global` -> `listen_any`. In JS, `event.listen()` hears everything unless a target is set; `WebviewWindow.listen` only hears its own target.

## JavaScript API changes

`@tauri-apps/api` now only ships core modules. Rename `@tauri-apps/api/tauri` to `@tauri-apps/api/core`:

```diff
import { invoke } from "@tauri-apps/api/tauri"
import { invoke } from "@tauri-apps/api/core"
```

`WebviewWindow` now comes from `@tauri-apps/api/webviewWindow`; `onMenuClicked` was removed (handle events when creating the menu in JS). Removed modules and their replacements (Cargo crate `tauri-plugin-<name> = "2"`, npm `@tauri-apps/plugin-<name>` `^2.0.0`):

| v1 module | v2 package | Rust registration |
| --- | --- | --- |
| `api/cli` | `@tauri-apps/plugin-cli` | `tauri_plugin_cli::init()` |
| `api/clipboard` | `@tauri-apps/plugin-clipboard-manager` | `tauri_plugin_clipboard_manager::init()` |
| `api/dialog` | `@tauri-apps/plugin-dialog` | `tauri_plugin_dialog::init()` |
| `api/fs` | `@tauri-apps/plugin-fs` | `tauri_plugin_fs::init()` |
| `api/global-shortcut` | `@tauri-apps/plugin-global-shortcut` | `tauri_plugin_global_shortcut::Builder::default().build()` (desktop-only target dependency) |
| `api/http` | `@tauri-apps/plugin-http` | `tauri_plugin_http::init()` |
| `api/notification` | `@tauri-apps/plugin-notification` | `tauri_plugin_notification::init()` |
| `api/os` | `@tauri-apps/plugin-os` | `tauri_plugin_os::init()` |
| `api/process` | `@tauri-apps/plugin-process` | `tauri_plugin_process::init()` |
| `api/shell` | `@tauri-apps/plugin-shell` | `tauri_plugin_shell::init()` |
| `api/updater` | `@tauri-apps/plugin-updater` | `tauri_plugin_updater::Builder::new().build()` |

Registration pattern:

```rust
fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
}
```

fs plugin renames: `Dir` -> `BaseDirectory`, `createDir` -> `mkdir`, `readBinaryFile` -> `readFile`, `writeBinaryFile` -> `writeFile`, `removeDir`/`removeFile` -> `remove`, `renameFile` -> `rename`; the old option interfaces (`FsOptions`, `FileEntry`, ...) were replaced per function. v1 git plugins `tauri-plugin-<name>-api` are now npm `@tauri-apps/plugin-<name>`.

## Environment variable renames

| v1 | v2 |
| --- | --- |
| `TAURI_PRIVATE_KEY` | `TAURI_SIGNING_PRIVATE_KEY` |
| `TAURI_KEY_PASSWORD` | `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` |
| `TAURI_SKIP_DEVSERVER_CHECK` | `TAURI_CLI_NO_DEV_SERVER_WAIT` |
| `TAURI_DEV_SERVER_PORT` | `TAURI_CLI_PORT` |
| `TAURI_PATH_DEPTH` | `TAURI_CLI_CONFIG_DEPTH` |
| `TAURI_FIPS_COMPLIANT` | `TAURI_BUNDLER_WIX_FIPS_COMPLIANT` |
| `TAURI_DEV_WATCHER_IGNORE_FILE` | `TAURI_CLI_WATCHER_IGNORE_FILENAME` |
| `TAURI_TRAY` | `TAURI_LINUX_AYATANA_APPINDICATOR` |
| `TAURI_APPLE_DEVELOPMENT_TEAM` | `APPLE_DEVELOPMENT_TEAM` |
| `TAURI_PLATFORM`, `TAURI_ARCH`, `TAURI_FAMILY`, `TAURI_PLATFORM_VERSION`, `TAURI_PLATFORM_TYPE`, `TAURI_DEBUG` | `TAURI_ENV_PLATFORM`, `TAURI_ENV_ARCH`, `TAURI_ENV_FAMILY`, `TAURI_ENV_PLATFORM_VERSION`, `TAURI_ENV_PLATFORM_TYPE`, `TAURI_ENV_DEBUG` |

## Other gotchas

- Permissions: v2 uses capability files in `src-tauri/capabilities`; plugin APIs fail until their permissions are granted there.
- Sidecars: the v1 allowlist entries for external binaries move to the new permissions system; the `process-command-api` flag is no longer needed; in Rust use `ShellExt` and `process::CommandEvent`.
- Resources: JS side moves to the fs plugin, Rust side to `app.path()`.
- The clipboard Rust snippet in the guide uses `tauri_plugin_clipboard` while the crate/npm package is `clipboard-manager`; check the plugin's own docs (tauridoc-plugins-system).

## Reference map

| File | Read it when |
| --- | --- |
| [references/start/migrate.md](references/start/migrate.md) | Deciding which guide applies (v1 vs 2.0 beta). |
| [references/start/migrate/from-tauri-1.md](references/start/migrate/from-tauri-1.md) | Any v1 upgrade: mobile prep, migrate command, config/Cargo/Rust/JS/env changes, per-plugin before/after code (CLI, clipboard, dialog, fs, global shortcut, http, notification, menu, OS, process, shell, tray, updater, path, window, resources, sidecar, permissions). Long file - navigate with `grep -n '^##' references/start/migrate/from-tauri-1.md` or jump to `### Migrate to <X> Plugin`. |
| [references/start/migrate/from-tauri-2-beta.md](references/start/migrate/from-tauri-2-beta.md) | Upgrading a 2.0 beta app: `core:` permission prefix, `core:default`, dev server / `TAURI_DEV_HOST` Vite change. |

## Examples

- [examples/Cargo.lib.toml](examples/Cargo.lib.toml) - `[lib]` block so the crate builds as a mobile library.
- [examples/lib.rs](examples/lib.rs) - shared `run()` entry point with `mobile_entry_point`.
- [examples/main.rs](examples/main.rs) - desktop `main.rs` calling `app_lib::run()`.
- [examples/vite.config.2.0.js](examples/vite.config.2.0.js) - dev server config using `TAURI_DEV_HOST` (replaces the beta `internal-ip` setup).
- [examples/menu-events.rs](examples/menu-events.rs) - v2 menu with `App::on_menu_event`.
- [examples/tray-icon.rs](examples/tray-icon.rs) - v2 `TrayIconBuilder` with menu and click events.
- [examples/updater-check.js](examples/updater-check.js) - manual update check replacing the removed v1 dialog.
- [examples/path-resolver.rs](examples/path-resolver.rs) - `app.path()` replacing `tauri::api::path`.
- [examples/shell-spawn.rs](examples/shell-spawn.rs) - spawning a process via the shell plugin and reading its events.
