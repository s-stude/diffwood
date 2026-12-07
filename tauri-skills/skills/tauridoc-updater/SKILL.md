---
name: tauridoc-updater
description: In-app auto-updates for Tauri v2 desktop apps with the updater plugin (tauri-plugin-updater crate, @tauri-apps/plugin-updater npm package). Use whenever a user wants to add auto-update, self-update or release channels, generate update signing keys (tauri signer generate, TAURI_SIGNING_PRIVATE_KEY, TAURI_SIGNING_PRIVATE_KEY_PASSWORD), configure plugins.updater pubkey / endpoints / installMode / dangerousInsecureTransportProtocol, set bundle.createUpdaterArtifacts (true or v1Compatible), write a static latest.json or a dynamic update server (204 No Content vs 200 JSON with version, url, signature), use check(), downloadAndInstall, download, install, relaunch, UpdaterExt, updater_builder, download_and_install, version_comparator for downgrades/rollback, custom target (macos-universal), on_before_exit, proxy/timeout/headers, or fix errors like missing .sig files, signature verification failure, pubkey is a path, or updater:default permission denied.
---

# Tauri v2 updater plugin

The updater plugin lets an installed desktop app (Windows, Linux, macOS) check an endpoint for a newer version, then download it, verify it and install it. Updates must be signed with a Tauri keypair; this cannot be turned off. The build signs the update artifacts with your private key, and the app checks them against the `pubkey` in `tauri.conf.json`. The endpoint can be a static JSON file (GitHub Releases, S3, a gist) or a dynamic server. You can check for updates from JavaScript (`check()` in `@tauri-apps/plugin-updater`) or from Rust (`app.updater()`), and the Rust builder can also override endpoints, the public key, the target and the version comparison at runtime.

## Related skills

- **tauridoc-code-signing**: OS code signing and notarization. This is separate from update signing, and you need both for a trustworthy release.
- **tauridoc-distribute**: GitHub Actions/tauri-action pipelines that produce `latest.json`, and CrabNebula Cloud as a hosted update server.
- **tauridoc-plugins-system**: `@tauri-apps/plugin-process` (`relaunch`) used after installing.
- **tauridoc-ipc**: channels for streaming download progress from Rust commands.
- **tauridoc-security**: capabilities and permissions (`updater:default`).
- **tauridoc-config**: `bundle.createUpdaterArtifacts` and the `plugins` config section.

## Setup

The plugin needs Rust 1.77.2 or newer. The quickest way is `npm run tauri add updater` (or the pnpm/yarn/deno/bun/cargo equivalent). To set it up manually:

```sh
cargo add tauri-plugin-updater --target 'cfg(any(target_os = "macos", windows, target_os = "linux"))'
```

```sh
npm install @tauri-apps/plugin-updater
```

Register it in `lib.rs` inside `setup` and guard it with `#[cfg(desktop)]`: see [examples/lib-register-plugin.rs](examples/lib-register-plugin.rs). Grant `updater:default` in `src-tauri/capabilities/default.json` so the frontend can call it. That grants `allow-check`, `allow-download`, `allow-install` and `allow-download-and-install`. Use the individual `updater:allow-*` / `updater:deny-*` permissions for finer control.

## Signing updates

1. Generate the keypair once, and keep the private key safe and backed up. If you lose it, apps already installed can never receive another update:

```sh
npm run tauri signer generate -- -w ~/.tauri/myapp.key
```

2. Put the **content** of the public key in `plugins.updater.pubkey`. A file path does not work.
3. At build time, export the private key. `.env` files are **not** read:

```sh
export TAURI_SIGNING_PRIVATE_KEY="Path or content of your private key"
# optionally also add a password
export TAURI_SIGNING_PRIVATE_KEY_PASSWORD=""
```

   On PowerShell: `$env:TAURI_SIGNING_PRIVATE_KEY="..."`.
4. Set `bundle.createUpdaterArtifacts` to `true` and run `tauri build`. Each updater bundle gets a `.sig` next to it:
   - Linux: `myapp.AppImage` + `myapp.AppImage.sig`
   - macOS: `myapp.app.tar.gz` + `myapp.app.tar.gz.sig`
   - Windows: `myapp-setup.exe` + `.sig`, and `myapp.msi` + `.sig`

   Set `"v1Compatible"` instead only while migrating users from Tauri v1. That produces `.tar.gz` / `.nsis.zip` / `.msi.zip` archives. The option will be removed in v3.

## Configuration

Full config: [examples/tauri.conf.json](examples/tauri.conf.json).

- `endpoints`: an array of URLs. TLS is enforced in production. The updater moves on to the next URL **only** when a request returns a non-2XX status. URL variables: `{{current_version}}`, `{{target}}` (`linux`/`windows`/`darwin`) and `{{arch}}` (`x86_64`/`i686`/`aarch64`/`armv7`). Custom variables are not supported; use a custom target instead.
- `dangerousInsecureTransportProtocol: true` allows non-HTTPS endpoints.
- `windows.installMode`: `"passive"` (the default, a progress bar with no interaction), `"basicUi"` (needs user interaction), or `"quiet"` (no feedback; it cannot elevate, so it only works for per-user installs or apps that already run as admin).

## Update server formats

- **Static JSON** ([examples/latest.json](examples/latest.json)): requires `version` (SemVer, a leading `v` is allowed), plus `platforms.<OS-ARCH>.url` and `platforms.<OS-ARCH>.signature`. `notes` and `pub_date` (RFC 3339) are optional. Tauri validates the **whole** file before it compares versions, so one incomplete platform entry breaks every platform. tauri-action generates this file for GitHub Releases.
- **Dynamic server** ([examples/dynamic-server-response.json](examples/dynamic-server-response.json)): return `204 No Content` when there is no update. Otherwise return `200 OK` with `version`, `url` and `signature` (required) plus `notes` and `pub_date`.
- In both formats, `signature` is the **content** of the `.sig` file, not a path or URL, and it changes with every build.
- CrabNebula Cloud provides a hosted dynamic update server (see tauridoc-distribute).

## Checking and installing

JavaScript ([examples/check-update.ts](examples/check-update.ts)): `check()` resolves to an `Update` or to `null` (the `available` field is deprecated). `update.downloadAndInstall(onEvent)` reports `Started` (`contentLength`), `Progress` (`chunkLength`) and `Finished` events. You can also call `download()` and then `install()`. Call `relaunch()` from `@tauri-apps/plugin-process` afterwards. `check()` accepts `{ proxy, timeout, headers, target }`.

Rust ([examples/check-update.rs](examples/check-update.rs)): `app.updater()?.check().await?`, then `update.download_and_install(on_chunk, on_finish)`, then `app.restart()`.

Platform behavior:
- **Windows** exits the app automatically when the install step runs, because of an installer limitation. Use `on_before_exit` to run code first.
- **macOS/Linux** need a relaunch to run the new version. You don't have to restart right away; you can let the user choose when.
- Supported platforms (plugin page table): Full support on Windows, Linux and macOS; No support on Android and iOS. Guard its registration and commands with `#[cfg(desktop)]`.

## Runtime configuration (Rust only for security-sensitive parts)

Builder values override the config file, and config values are the fallback.

```rust
use tauri_plugin_updater::UpdaterExt;
let channel = if beta { "beta" } else { "stable" };
let update_url = format!("https://{channel}.myserver.com/{{{{target}}}}-{{{{arch}}}}/{{{{current_version}}}}");


let update = app
  .updater_builder()
  .endpoints(vec![update_url])?
  .build()?
  .check()
  .await?;
```

- Inside `format!()`, escape the variables as `{{{{target}}}}`.
- Key rotation: `.pubkey("<your public key>")` on `tauri_plugin_updater::Builder` or on `updater_builder()`.
- Custom target (e.g. a universal macOS binary): `.target("macos-universal")` in Rust or `check({ target: 'macos-universal' })` in JS. With a static JSON file, the target string is matched against the `platforms` key. `tauri_plugin_updater::target()` returns the default `$target-$arch`, or `None` on unsupported platforms.
- Downgrades or rollback: `.version_comparator(|current, update| update.version != current)`. The default comparison is `update.version > current`.
- `.timeout(Duration)`, `.proxy(url)` and `.header(k, v)` set request options, and `.on_before_exit(|| ...)` runs a Windows pre-exit hook.

To stream download progress to the UI, expose commands that use a `Channel<DownloadEvent>`: see [examples/updater-commands.rs](examples/updater-commands.rs). The doc snippet declares `let started = false;` and then assigns to it, so declare it `let mut` for it to compile. Also finish the builder chain with `.run(tauri::generate_context!())`.

## Reference map

- [references/plugin/updater.md](references/plugin/updater.md) (~880 lines): the whole guide. Read it for setup, key generation, artifacts per platform, config keys, static and dynamic server formats, JS/Rust check code, the channel-based command, runtime configuration and permissions. Navigate with `grep -n '^##' references/plugin/updater.md`. Main headings: Setup, Signing updates, Tauri Configuration, Server Support, Checking for Updates, Runtime Configuration, Permissions, Permission Table.
- [references/reference/javascript/updater.md](references/reference/javascript/updater.md): the JS API: the `Update` class (`version`, `currentVersion`, `date`, `body`, `rawJson`, `download`, `install`, `downloadAndInstall`, `close`), `CheckOptions`, `DownloadOptions`, the `DownloadEvent` type and `check()`. Read it for exact signatures.

## Examples

- [examples/lib-register-plugin.rs](examples/lib-register-plugin.rs): registers the plugin for desktop in `setup`.
- [examples/tauri.conf.json](examples/tauri.conf.json): `createUpdaterArtifacts`, `pubkey`, `endpoints` and Windows `installMode`.
- [examples/capabilities-default.json](examples/capabilities-default.json): grants `updater:default`.
- [examples/latest.json](examples/latest.json): static update manifest template.
- [examples/dynamic-server-response.json](examples/dynamic-server-response.json): 200 response body for a dynamic server.
- [examples/check-update.ts](examples/check-update.ts): check, download with progress, install and relaunch from JS.
- [examples/check-update.rs](examples/check-update.rs): the same flow in Rust at startup.
- [examples/updater-commands.rs](examples/updater-commands.rs): `fetch_update` / `install_update` commands with a pending-update state and a progress channel.
