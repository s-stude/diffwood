---
name: tauridoc-config
description: Tauri v2 configuration reference - tauri.conf.json, tauri.conf.json5 and Tauri.toml. Use whenever a user edits or asks about any Tauri config key - identifier, productName, version, mainBinaryName, build (devUrl, frontendDist, beforeDevCommand, beforeBuildCommand, beforeBundleCommand, features, runner, removeUnusedCommands), app (windows/WindowConfig, trayIcon, withGlobalTauri, macOSPrivateApi, enableGTKAppId, security csp/devCsp/capabilities/assetProtocol/headers/pattern/freezePrototype), bundle (active, targets, icon, resources, externalBin, fileAssociations, createUpdaterArtifacts, macOS/dmg, windows/nsis/wix/webviewInstallMode, linux deb/rpm/appimage, android, iOS) and plugins. Covers platform-specific files (tauri.linux.conf.json, tauri.windows.conf.json, tauri.macos.conf.json, tauri.android.conf.json, tauri.ios.conf.json), JSON Merge Patch rules, the --config flag for build flavors, config-json5/config-toml Cargo features, and how Cargo.toml and package.json relate to Tauri.
---

# Tauri v2 configuration (tauri.conf.json)

Tauri apps are configured through `src-tauri/tauri.conf.json` (or `tauri.conf.json5` / `Tauri.toml`). It defines where the frontend comes from (`build`), app metadata (`identifier`, `productName`, `version`), runtime behaviour (`app`: windows, tray icon, security), bundler/installer settings (`bundle`) and per-plugin settings (`plugins`). It is read by both the Tauri runtime and the Tauri CLI. `Cargo.toml` holds the Rust crates (`tauri`, `tauri-build`) and `package.json` holds the frontend/CLI packages and scripts hooked into `beforeDevCommand`/`beforeBuildCommand`.

## Related skills

- **tauridoc-cli** - `tauri dev/build/bundle --config`, env vars such as `TAURI_ENV_*` set for hook commands.
- **tauridoc-security** - meaning of capabilities, permissions, scopes, CSP, headers, asset protocol, isolation pattern.
- **tauridoc-window-ui** - window options, tray icons, menus at runtime (JS/Rust APIs).
- **tauridoc-resources** - `bundle > resources`, `bundle > externalBin` (sidecars), `bundle > icon`.
- **tauridoc-distribute** / **tauridoc-code-signing** - what the `bundle` macOS/windows/linux/android/iOS options do in practice.
- **tauridoc-updater** - `bundle > createUpdaterArtifacts`, `plugins > updater`.
- **tauridoc-setup** / **tauridoc-frontend** - picking `devUrl`, `frontendDist` and dev commands per framework.
- **tauridoc-migration** - v1 to v2 config renames.

## Quick start

Top-level shape (`identifier` is the only required key):

```json
{
  "productName": "tauri-app",
  "version": "0.1.0",
  "build": {
    "beforeBuildCommand": "",
    "beforeDevCommand": "",
    "devUrl": "http://localhost:3000",
    "frontendDist": "../dist"
  },
  "app": {
    "security": {
      "csp": null
    },
    "windows": [
      {
        "fullscreen": false,
        "height": 600,
        "resizable": true,
        "title": "Tauri App",
        "width": 800
      }
    ]
  },
  "bundle": {},
  "plugins": {}
}
```

Hook the frontend scripts from `package.json`:

```json
{
  "build": {
    "beforeDevCommand": "yarn dev",
    "beforeBuildCommand": "yarn build"
  }
}
```

### JSON5 / TOML

Enable the `config-json5` or `config-toml` feature on BOTH `tauri` and `tauri-build`:

```toml
[build-dependencies]
tauri-build = { version = "2.0.0", features = [ "config-json5" ] }


[dependencies]
tauri = { version = "2.0.0", features = [  "config-json5" ] }
```

JSON5 file name is `tauri.conf.json` or `tauri.conf.json5`; TOML file name is `Tauri.toml`. JSON5 and TOML allow comments; TOML may use kebab-case keys (`dev-url`, `before-dev-command`). Keys are case-sensitive in all formats.

### Platform-specific files and build flavors

Tauri merges `tauri.<platform>.conf.json` (`linux`, `windows`, `macos`, `android`, `ios`; or `Tauri.<platform>.toml`) into the main config using JSON Merge Patch (RFC 7396). Extra files can be merged with `--config` on `dev`, `build`, `bundle`, `android dev/build`, `ios dev/build` (raw JSON string or path to a JSON file):

```sh
npm run tauri build -- --config src-tauri/tauri.beta.conf.json
```

```sh
cargo tauri build --config src-tauri/tauri.beta.conf.json
```

## Key facts and gotchas

- **Arrays are replaced, not merged.** In a platform file or `--config` patch, `bundle.resources`, `app.windows` etc. replace the base array wholesale; a replaced window entry falls back to defaults for omitted fields. Repeat everything you want to keep. Objects merge key by key.
- **`identifier`** must be reverse-DNS, only `A-Z a-z 0-9 - .`, and unique (used for bundle ID and webview data dir). The default `com.tauri.dev` is rejected by `tauri build`.
- **`productName`** must be changed before publishing: names .app/.dmg (macOS), deb/rpm package names (kebab-cased, Linux), installers/install dir/registry key and the default WiX upgrade code (Windows). Pattern `^[^/\:*?"<>|]+$`.
- **`version`** is semver or a path to a `package.json`; falls back to `Cargo.toml`. Android default versionCode = `major*1000000 + minor*1000 + patch` (override `bundle > android > versionCode`, max 2100000000).
- **`mainBinaryName`** renames the cargo binary; do not include `.exe`.
- **`build.devUrl`** - dev server URL; omit it and use `frontendDist` to get the CLI's built-in static dev server. **`build.frontendDist`** - dir (embedded recursively, `index.html` entry), list of files (all placed at root), or a URL (nothing embedded).
- **`beforeDevCommand`** may be a string or `{ "script", "cwd", "wait" }`; `beforeBuildCommand`/`beforeBundleCommand` take `{ "script", "cwd" }`. Hooks get `TAURI_ENV_PLATFORM`, `TAURI_ENV_ARCH`, `TAURI_ENV_FAMILY`, `TAURI_ENV_PLATFORM_VERSION`, `TAURI_ENV_TARGET_TRIPLE`, and `TAURI_ENV_DEBUG` for debug builds.
- **`build.removeUnusedCommands`** strips plugin commands not allowed by the ACL during `tauri build` (needs tauri 2.4 + tauri-plugin 2.1; ignores dynamic ACLs).
- **`app.windows`** - label defaults to `"main"`; each window needs a unique `label`. Set `"create": false` to build it later from Rust with `WebviewWindowBuilder::from_config` (see example). `url` defaults to `"index.html"`.
- **`app.withGlobalTauri`** injects the API as `window.__TAURI__`.
- **`app.security.capabilities`** - empty/unset means every file in `src-tauri/capabilities/` is enabled; setting it gives explicit control (identifiers or inline capabilities).
- **`app.security.csp`** is injected into all HTML in production (and dev unless `devCsp` is set). `dangerousDisableAssetCspModification` turns off Tauri's nonce/hash injection. `freezePrototype` runs `Object.freeze(Object.prototype)` and can break polyfills.
- **`app.security.pattern`** - `brownfield` (default) or `{ "use": "isolation", "options": { "dir": ... } }`.
- **`useHttpsScheme`** (window option, Windows/Android) - changing it between releases moves IndexedDB/cookies/localStorage and loses old data.
- **`app.enableGTKAppId`** (Linux) fixes Wayland/GNOME icons and grouping but prevents running multiple instances.
- **`app.macOSPrivateApi`** enables transparent background on macOS (private API).
- **`bundle.targets`** - `"all"` (default) or any of `deb`, `rpm`, `appimage`, `nsis`, `msi`, `app`, `dmg`. `bundle.active` must be true to produce installers.
- **`bundle.externalBin`** needs `name-<target-triple>[.exe]` files per platform.
- **`bundle.windows.webviewInstallMode`** - `downloadBootstrapper` (default), `embedBootstrapper` (+1.8MB), `offlineInstaller` (+127MB), `fixedRuntime` (+180MB), `skip`.
- **`bundle.windows.allowDowngrades`** defaults to `true`; **`build.windows.staticVCRuntime`** defaults to `true`.
- **`bundle.android.autoIncrementVersionCode`** requires committing `tauri.properties` (remove it from `src-tauri/gen/android/app/.gitignore`).
- **Cargo.toml**: keep `tauri`/`tauri-build` on the same minor as the CLI; `tauri dev`/`build` manage the `tauri` `features = []` list automatically; commit `Cargo.lock`. Pin exact versions with `=2.0.0`.
- **package.json**: the `"tauri": "tauri"` script is only needed with npm.

## Reference map

- [references/develop/configuration-files.md](references/develop/configuration-files.md) (~310 lines) - read first for "which file do I edit": tauri.conf.json overview, JSON5/TOML support, platform-specific files and the merge-patch example, `--config` flavors (beta app example, commands per package manager), Cargo.toml and package.json explained.
- [references/reference/config.md](references/reference/config.md) (~3790 lines, generated schema) - the authoritative list of every key, type and default. Do NOT read it whole; jump to the section you need.

### Navigating reference/config.md

The file has two parts: top-level keys (lines 1-248), then `## Definitions` (line 249+) with one `### TypeName` per schema type, alphabetical. Each type lists **Object Properties**, then one `##### propertyName` per property (with type, description, default, `###### Platform-specific` notes).

Useful commands:

```sh
grep -n '^### ' references/reference/config.md
```

```sh
grep -n '^##### frontendDist' references/reference/config.md
```

Then read ~40-80 lines from that offset. Property names are camelCase exactly as in JSON (`##### beforeDevCommand`, `##### titleBarStyle`). Some unions (e.g. `BeforeDevCommand`, `HookCommand`, `FsScope`, `WebviewInstallMode`, `PatternKind`, `Color`) have their nested properties inlined on a single long bullet line, so grep the type name instead.

Section map (JSON path -> type heading, approx. line):

| JSON path | Type heading | Line |
| --- | --- | --- |
| top-level `identifier`, `productName`, `version`, `mainBinaryName`, defaults of `app`/`build`/`bundle` | (top section) | 1-248 |
| `app` | `### AppConfig` | 305 |
| `app.windows[]` (all ~60 window options: size, decorations, transparent, titleBarStyle, url, userAgent, dragDropEnabled, devtools, incognito, dataDirectory, backgroundThrottling...) | `### WindowConfig` | 2712 |
| `app.windows[].windowEffects` | `### WindowEffectsConfig` / `### WindowEffect` | 3445 / 3409 |
| `app.trayIcon` | `### TrayIconConfig` | 2586 |
| `app.security` (csp, devCsp, capabilities, headers, pattern, freezePrototype) | `### SecurityConfig` | 2407 |
| inline capabilities / permission entries | `### Capability`, `### CapabilityRemote`, `### PermissionEntry` | 967, 1126, 2194 |
| `app.security.headers` | `### HeaderConfig` | 1511 |
| `app.security.assetProtocol` / scope globs and `$APPDATA`-style variables | `### AssetProtocolConfig`, `### FsScope` | 460, 1489 |
| `app.security.csp` value forms | `### Csp`, `### CspDirectiveSources` | 1154, 1163 |
| `build` | `### BuildConfig` (+ `### BeforeDevCommand`, `### HookCommand`, `### FrontendDist`, `### RunnerConfig`, `### WindowsBuildConfig`) | 512 |
| `bundle` (active, targets, icon, resources, externalBin, publisher, category, license...) | `### BundleConfig` | 622 |
| `bundle.resources` / `bundle.targets` | `### BundleResources`, `### BundleTarget`, `### BundleType` | 922, 931, 941 |
| `bundle.fileAssociations[]` | `### FileAssociation` (+ `ExportedFileAssociation`, `BundleTypeRole`, `HandlerRank`) | 1395 |
| `bundle.createUpdaterArtifacts` | `### Updater`, `### V1Compatible` | 2660 |
| `bundle.macOS` (entitlements, signingIdentity, hardenedRuntime, minimumSystemVersion, infoPlist, frameworks) | `### MacConfig` | 1853 |
| `bundle.macOS.dmg` | `### DmgConfig` | 1301 |
| `bundle.windows` (signCommand, certificateThumbprint, timestampUrl, webviewInstallMode) | `### WindowsConfig` (+ `### CustomSignCommandConfig`, `### WebviewInstallMode`) | 3524 |
| `bundle.windows.nsis` (installMode, installerHooks, languages, compression) | `### NsisConfig` | 2000 |
| `bundle.windows.wix` (upgradeCode, fragmentPaths, language) | `### WixConfig` | 3629 |
| `bundle.linux` | `### LinuxConfig`, `### AppImageConfig`, `### DebConfig`, `### RpmConfig` | 1775, 435, 1181, 2274 |
| `bundle.android` | `### AndroidConfig` | 251 |
| `bundle.iOS` | `### IosConfig` | 1716 |
| `plugins` | `### PluginConfig` | 2203 |

## Examples

- [examples/tauri.conf.json](examples/tauri.conf.json) - minimal full config with build, app.windows, security and empty bundle/plugins.
- [examples/tauri.conf.json5](examples/tauri.conf.json5) - the same kind of config in JSON5 with comments and plugin (updater) settings.
- [examples/Tauri.toml](examples/Tauri.toml) - TOML equivalent with kebab-case keys and `[[app.windows]]`.
- [examples/Cargo.toml](examples/Cargo.toml) - barebones `src-tauri/Cargo.toml` with `tauri` and `tauri-build`; header shows how to add `config-json5`/`config-toml`.
- [examples/tauri.linux.conf.json](examples/tauri.linux.conf.json) - platform-specific override file (replaces `bundle.resources`, adds `plugins.cli`).
- [examples/tauri.beta.conf.json](examples/tauri.beta.conf.json) - build-flavor patch for `--config` (separate productName/identifier).
- [examples/security-capabilities.json](examples/security-capabilities.json) - `app.security.capabilities` mixing a file reference and an inline capability.
- [examples/window-from-config.rs](examples/window-from-config.rs) - create a `"create": false` window from config in `setup`.
- [examples/installer-hooks.nsh](examples/installer-hooks.nsh) - NSIS hook macros for `bundle > windows > nsis > installerHooks`.
