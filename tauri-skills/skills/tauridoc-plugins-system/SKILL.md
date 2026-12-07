---
name: tauridoc-plugins-system
description: Tauri v2 official system-integration plugins - shell (tauri-plugin-shell, @tauri-apps/plugin-shell, Command.create, Command.sidecar, spawn, execute, shell:allow-execute scopes), process (exit, relaunch e.g. after an update, app.restart), os-info (tauri-plugin-os, platform, arch, version, locale), clipboard-manager (readText, writeText, writeImage, writeHtml), notification (sendNotification, requestPermission, channels, actions, schedule), dialog (open/save file pickers, ask, confirm, message, DialogExt, blocking_pick_file) and log (tauri-plugin-log, targets Stdout/Webview/LogDir/Folder, attachConsole, rotation). Use this skill whenever a Tauri app needs to run a child process or CLI, quit or restart itself, detect the OS, copy or paste, show native notifications or file dialogs, or configure logging - including tauri add commands, lib.rs registration, capability permission identifiers, platform limits on Android/iOS, and errors like a rejected Command due to denied access or scope.
---

# Tauri v2 system plugins: shell, process, os, clipboard, notification, dialog, log

These official plugins connect a Tauri v2 app to the operating system: spawning programs (shell), controlling the app process (process), reading OS facts (os), the clipboard (clipboard-manager), native notifications (notification), native message and file dialogs (dialog) and structured logging (log). Every plugin follows the same pattern: add the Rust crate, register it on `tauri::Builder` in `src-tauri/src/lib.rs`, optionally install the npm guest bindings, then grant permissions in a capability file in `src-tauri/capabilities/`. Most commands are blocked until a permission allows them.

## Related skills

- `tauridoc-security` - capabilities, permissions and scopes in depth (how `allow`/`deny` scope objects work).
- `tauridoc-resources` - sidecars (`bundle > externalBin`) that `Command.sidecar` runs.
- `tauridoc-plugins-desktop` - opener (the replacement for `shell.open`), deep links, single instance, autostart.
- `tauridoc-plugins-storage` - fs plugin, which consumes the paths/URIs returned by dialog; persisted-scope.
- `tauridoc-plugins-mobile` - haptics, biometric and other mobile-only plugins.
- `tauridoc-plugin-development` - writing your own plugin and its permissions.
- `tauridoc-debugging` - devtools and inspecting logs during development.
- `tauridoc-ipc` - commands and events if you would rather wrap system access in your own command.

## Selection guide

| Need | Plugin | Documented support (Windows / Linux / macOS / Android / iOS) |
| --- | --- | --- |
| Run `git`, `sh`, `node` or a bundled sidecar; stream stdout/stderr; write to stdin | shell | Full / Full / Full / Partial / Partial - mobile only allows opening URLs via `open` |
| Open a URL or file in the default app / reveal in file explorer | opener (see `tauridoc-plugins-desktop`); `shell.open` is superseded | see that skill |
| Quit the app with an exit code or restart it (e.g. after an update) | process | Full / Full / Full / No / No |
| Detect platform, arch, OS version, locale, hostname, EOL | os | Full on all five |
| Copy/paste text, images or HTML | clipboard-manager | Full / Full / Full / Partial / Partial - mobile: only plain-text content |
| Native toast/notification, Android channels, mobile action buttons | notification | Full on all five - Windows: only works for installed apps; shows the PowerShell name and icon in development |
| File/folder picker, save dialog, yes/no, ok/cancel, message box | dialog | Full / Full / Full / Partial / Partial - mobile: no folder picker |
| Log from Rust and JS to stdout, the webview console or rotating files | log | Full on all five |

## Common setup pattern

Every plugin can be added automatically; the CLI adds the crate, registers it and adds the npm package:

```sh
npm run tauri add shell
```

Equivalent `tauri add` names: `shell`, `process`, `os`, `clipboard-manager`, `notification`, `dialog`, `log` (also via `yarn run tauri add`, `pnpm tauri add`, `deno task tauri add`, `bun tauri add`, `cargo tauri add`).

Manual registration follows this shape (swap the init call per plugin):

```rust
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
```

All these plugins require Rust 1.77.2 or newer. With `"withGlobalTauri": true` the JS APIs are also on `window.__TAURI__` (e.g. `window.__TAURI__.shell`, `.process`, `.os`, `.clipboardManager`, `.notification`, `.dialog`, `.log`).

## Plugin quick reference

### shell - spawn child processes

- Install: `cargo add tauri-plugin-shell`, `npm install @tauri-apps/plugin-shell`, `tauri add shell`.
- Register: `.plugin(tauri_plugin_shell::init())`.
- Default permission `shell:default` = `allow-open` only (http(s), `tel:`, `mailto:`). Executing needs `shell:allow-execute` / `shell:allow-spawn` (plus `allow-kill`, `allow-stdin-write`) **with a scope** listing each program.
- Platforms: Full support on Windows, Linux, macOS; Partial on Android and iOS (only opening URLs via `open`).
- For `shell.open`, the docs now point to the Opener plugin.

```javascript
import { Command } from '@tauri-apps/plugin-shell';
let result = await Command.create('exec-sh', [
  '-c',
  "echo 'Hello World!'",
]).execute();
```

Scope entries are `{ name, cmd, sidecar?, args? }`. `name` is what you pass to `Command.create` (for a sidecar, the `bundle > externalBin` value, and `cmd` is ignored). `args`: `true` = any, `false` = none (the default), or an array of fixed strings and `{ "validator": "regex" }` objects. A program not in the scope makes the promise reject with denied access. Use `execute()` for collected output (`code`, `signal`, `stdout`, `stderr`) or `spawn()` for a `Child` with `pid`, `write()`, `kill()` and `stdout`/`stderr` `data` events. `SpawnOptions` accept `cwd`, `env`, `encoding`.

### process - exit and relaunch

- Install: `cargo add tauri-plugin-process`, `npm install @tauri-apps/plugin-process`, `tauri add process`.
- Register: `.plugin(tauri_plugin_process::init())`.
- Default permission `process:default` = `allow-exit`, `allow-restart`.
- Platforms: Full support on Windows, Linux, macOS; No support on Android and iOS.

```javascript
import { exit, relaunch } from '@tauri-apps/plugin-process';
await exit(0);
await relaunch();
```

In Rust no plugin is needed: `app.exit(0);` and `app.restart();` on an `AppHandle`.

### os - operating system information

- Install: `cargo add tauri-plugin-os`, `npm install @tauri-apps/plugin-os`, `tauri add os`.
- Register: `.plugin(tauri_plugin_os::init())`.
- Default permission `os:default` = `allow-arch`, `allow-exe-extension`, `allow-family`, `allow-locale`, `allow-os-type`, `allow-platform`, `allow-version`. **Not** hostname - add `os:allow-hostname` explicitly.
- Platforms: Full support on Windows, Linux, macOS, Android, iOS.

```javascript
import { platform } from '@tauri-apps/plugin-os';
const currentPlatform = platform();
```

`platform()`, `arch()`, `family()`, `type()`, `version()`, `exeExtension()`, `eol()` are synchronous; `locale()` and `hostname()` return promises (may be `null`). Rust: `tauri_plugin_os::platform()`.

### clipboard-manager - read and write the clipboard

- Install: `cargo add tauri-plugin-clipboard-manager`, `npm install @tauri-apps/plugin-clipboard-manager`, `tauri add clipboard-manager`.
- Register: `.plugin(tauri_plugin_clipboard_manager::init())`.
- Default permission: **none**. Grant what you need, e.g. `clipboard-manager:allow-read-text`, `clipboard-manager:allow-write-text` (also `allow-read-image`, `allow-write-image`, `allow-write-html`, `allow-clear`).
- Platforms: Full support on desktop; Partial on Android/iOS (only plain-text content: `readImage`, `writeImage`, `writeHtml` unsupported; `clear` on Android needs SDK 28+).

```javascript
import { writeText, readText } from '@tauri-apps/plugin-clipboard-manager';
await writeText('Tauri is awesome!');
const content = await readText();
```

```rust
use tauri_plugin_clipboard_manager::ClipboardExt;
app.clipboard().write_text("Tauri is awesome!".to_string()).unwrap();
```

### notification - native notifications

- Install: `cargo add tauri-plugin-notification`, `npm install @tauri-apps/plugin-notification`, `tauri add notification`.
- Register: `.plugin(tauri_plugin_notification::init())`.
- Default permission `notification:default` = everything (`allow-notify`, `allow-request-permission`, `allow-is-permission-granted`, channels, actions, pending/active, etc.).
- Platforms: Full support on all five; on Windows it only works for installed apps and shows the PowerShell name and icon in development.
- Flow: `isPermissionGranted()` -> `requestPermission()` -> `sendNotification({ title, body })`. Rust: `app.notification().builder().title(..).body(..).show()` via `NotificationExt`.
- Actions (`registerActionTypes`, `onAction`) are **mobile only**. Channels (`createChannel`, `channels`, `removeChannel`) are mainly Android; create the channel before sending with `channelId`, or the notification will not display. Attachments use `asset://` or `file://` URLs. `Schedule.at/every/interval` schedules notifications.

### dialog - native dialogs and file pickers

- Install: `cargo add tauri-plugin-dialog`, `npm install @tauri-apps/plugin-dialog`, `tauri add dialog`.
- Register: `.plugin(tauri_plugin_dialog::init())`.
- Default permission `dialog:default` = `allow-message`, `allow-save`, `allow-open`. `allow-ask`/`allow-confirm` are deprecated aliases of `allow-message`.
- Platforms: Full support on desktop; Partial on Android/iOS (no folder picker).
- Returned paths: filesystem paths on Linux, Windows, macOS; `file://` URIs on iOS; content URIs on Android. The fs plugin accepts all of them.

```javascript
import { open } from '@tauri-apps/plugin-dialog';
const file = await open({
  multiple: false,
  directory: false,
});
```

JS: `ask`/`confirm` resolve to booleans, `message` returns `MessageDialogResult` (custom `buttons` since 2.4.0), `open` returns `string | string[] | null`, `save` returns `string | null`. Selected paths are added to the fs and asset protocol scopes but not persisted across restarts (see persisted-scope). Mobile options: `pickerMode` (`document`, `media`, `image`, `video`) and `fileAccessMode` (`copy`, `scoped`; iOS 14+). Rust: `app.dialog()` via `DialogExt` - `message(..).blocking_show()` or `.show(|result| ..)`, `file().blocking_pick_file()`, `file().pick_file(|p| ..)`, `file().add_filter(..).blocking_save_file()`.

### log - configurable logging

- Install: `cargo add tauri-plugin-log`, `npm install @tauri-apps/plugin-log`, `tauri add log`.
- Register: `.plugin(tauri_plugin_log::Builder::new().build())`.
- Default permission `log:default` = `allow-log`.
- Platforms: Full support on Windows, Linux, macOS, Android, iOS.
- JS: `trace`, `debug`, `info`, `warn`, `error`, `attachConsole`, `attachLogger`. Rust: the `log` crate (`log = "0.4"` in `Cargo.toml`) with `log::info!` etc.
- Defaults: logs go to stdout and a file in the app log dir. `clear_targets()` removes defaults. Targets: `TargetKind::Stdout`, `Stderr`, `Webview` (pair with `attachConsole()`), `LogDir { file_name }`, `Folder { path, file_name }`.
- Builder options: `level(log::LevelFilter::Info)`, `level_for("my_crate_name::commands", ..)`, `filter(|metadata| ..)`, `format(..)`, `clear_format()`, `max_file_size(50_000)`, `rotation_strategy(RotationStrategy::KeepAll)`, `timezone_strategy(TimezoneStrategy::UseLocal)`.
- LogDir location: Linux `$XDG_DATA_HOME/{bundleIdentifier}/logs`, macOS `{homeDir}/Library/Logs/{bundleIdentifier}`, Windows `{FOLDERID_LocalAppData}/{bundleIdentifier}/logs`.

```rust
tauri_plugin_log::Builder::new()
  .target(tauri_plugin_log::Target::new(
    tauri_plugin_log::TargetKind::Webview,
  ))
  .build()
```

## Permissions example

Add plugin permissions to `src-tauri/capabilities/default.json`:

```json
{
  "$schema": "../gen/schemas/desktop-schema.json",
  "identifier": "main-capability",
  "description": "Capability for the main window",
  "windows": ["main"],
  "permissions": ["log:default"]
}
```

Combine identifiers as needed, e.g. `"process:default"`, `"os:default"`, `"dialog:default"`, `"notification:default"`, `"clipboard-manager:allow-write-text"`, and a scoped `shell:allow-execute` object (see the example files).

## Gotchas

- Clipboard has no default permission; calls fail until you add `clipboard-manager:allow-*` entries.
- Shell execution is denied without a scope entry whose `name` matches `Command.create(name)`; arguments must match the `args` rules.
- `os:default` omits `hostname`.
- Windows notifications need an installed app to show your app identity.
- Dialog paths on mobile are URIs, not filesystem paths; pass them to the fs plugin rather than string-manipulating them.
- Notification action buttons are mobile only; an invalid channel id (channel not created yet) prevents display.

## Reference map

Plugin guides (setup, usage, permission tables):

- [references/plugin/shell.md](references/plugin/shell.md) - shell setup, JS/Rust usage, execute scope example, full permission table.
- [references/plugin/process.md](references/plugin/process.md) - exit/relaunch in JS, `app.exit`/`app.restart` in Rust, permissions.
- [references/plugin/os-info.md](references/plugin/os-info.md) - OS plugin setup, `platform` example, default permission contents.
- [references/plugin/clipboard.md](references/plugin/clipboard.md) - clipboard setup, text read/write in JS and Rust, permission table.
- [references/plugin/notification.md](references/plugin/notification.md) - sending, actions, attachments, channels (452 lines; `grep -n '^##' references/plugin/notification.md`).
- [references/plugin/dialog.md](references/plugin/dialog.md) - JS dialogs (ask/confirm/message/open/save) and Rust builders; path formats per platform (`grep -n '^###' references/plugin/dialog.md`).
- [references/plugin/logging.md](references/plugin/logging.md) - targets, file persistence, rotation, filtering, formatting, timezone.

JavaScript API references (exact signatures and option types):

- [references/reference/javascript/shell.md](references/reference/javascript/shell.md) - scope rules, `Command`, `Child`, `SpawnOptions`, `ChildProcess`, `open()` (1208 lines; read the Security section at the top, then `grep -nE '^#{3,5} ' references/reference/javascript/shell.md`).
- [references/reference/javascript/process.md](references/reference/javascript/process.md) - `exit(code)`, `relaunch()`.
- [references/reference/javascript/os.md](references/reference/javascript/os.md) - `Arch`, `Family`, `OsType`, `Platform` and all functions.
- [references/reference/javascript/clipboard-manager.md](references/reference/javascript/clipboard-manager.md) - `readText`, `writeText`, `readImage`, `writeImage`, `writeHtml`, `clear` with platform notes.
- [references/reference/javascript/notification.md](references/reference/javascript/notification.md) - `Options` fields, `Schedule`, `Channel`, `Importance`, `Visibility`, pending/active APIs (905 lines; `grep -n '^###' references/reference/javascript/notification.md`).
- [references/reference/javascript/dialog.md](references/reference/javascript/dialog.md) - `OpenDialogOptions`, `SaveDialogOptions`, `DialogFilter`, `MessageDialogButtons`, `PickerMode`, `FileAccessMode`.
- [references/reference/javascript/log.md](references/reference/javascript/log.md) - `LogLevel`, `LogOptions`, logging functions, `attachConsole`, `attachLogger`.

## Examples

- [examples/shell-capability.json](examples/shell-capability.json) - capability allowing `sh -c <arg>` through a scoped `shell:allow-execute`.
- [examples/shell-git-commit-capability.json](examples/shell-git-commit-capability.json) - scope for `git commit -m <message>` with a regex validator.
- [examples/shell-command.ts](examples/shell-command.ts) - `Command.create(..).execute()`, spawning with stdout/stderr listeners and writing to stdin.
- [examples/shell-command.rs](examples/shell-command.rs) - running a command from Rust with `ShellExt`.
- [examples/dialog.ts](examples/dialog.ts) - ask, confirm, message, multi-file open with filters, save.
- [examples/dialog.rs](examples/dialog.rs) - Rust message dialogs and file pick/save builders.
- [examples/notification.ts](examples/notification.ts) - permission check, send, create and use an Android channel.
- [examples/notification.rs](examples/notification.rs) - sending a notification from `setup` with `NotificationExt`.
- [examples/notification-actions.ts](examples/notification-actions.ts) - mobile action types and `onAction` listener.
- [examples/log-builder.rs](examples/log-builder.rs) - per-target formatters with `clear_format` and `targets`.
- [examples/log-forward-console.ts](examples/log-forward-console.ts) - forward `console.*` to the log plugin and attach the webview console.
