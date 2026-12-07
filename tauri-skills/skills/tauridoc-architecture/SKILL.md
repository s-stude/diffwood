---
name: tauridoc-architecture
description: Tauri v2 architecture and project background from the official docs. Use when someone asks how Tauri works under the hood or how it differs from Electron, what the core crates do (tauri, tauri-runtime, tauri-macros, tauri-utils, tauri-build, tauri-codegen, tauri-runtime-wry, tauri-bundler, tauri-cli, cli.js, create-tauri-app, tauri-action), what TAO and WRY are, the Core process vs WebView process model, which webview each platform uses (WebView2 on Windows, WKWebView on macOS/iOS, webkit2gtk on Linux, Android System WebView) and which WebKit/Safari/Chromium version a target ships, how to reduce app or binary size (Cargo release profile, lto, opt-level, strip, panic abort, build.removeUnusedCommands), or Tauri philosophy, governance, licensing (MIT/Apache-2.0), trademark rules and the Tauri Book.
---

# Tauri architecture, process model, webviews and app size

Tauri is a polyglot toolkit for building desktop and mobile apps from a Rust core plus an HTML/JS frontend rendered in the operating system's own webview. The final binary is compiled Rust (no bundled runtime, no bundled browser engine), which is why Tauri apps are small and not trivial to reverse engineer. The `tauri` crate ties together runtime, macros, utilities and API; `tao` creates windows and `wry` drives the webview. At runtime a single privileged Core process orchestrates one or more WebView processes, and all IPC flows through the Core.

## Related skills

- tauridoc-ipc: commands, events, channels, state, isolation pattern (how the two processes talk).
- tauridoc-js-api: the `@tauri-apps/api` package that the frontend uses.
- tauridoc-security: capabilities, permissions and CSP (the least-privilege story behind the process model).
- tauridoc-config: full `tauri.conf.json` reference (including `build.removeUnusedCommands`).
- tauridoc-setup: creating a project with create-tauri-app and prerequisites (WebView2, webkit2gtk).
- tauridoc-plugin-development: writing plugins (Rust + JS API glue).
- tauridoc-distribute and tauridoc-cli: bundler and CLI usage.
- tauridoc-debugging: inspecting the webview (web inspector, Linux graphics issues).

## Core crates at a glance

Read [references/concept/architecture.md](references/concept/architecture.md) for the full descriptions.

| Piece | Role |
| --- | --- |
| `tauri` | Main crate; reads `tauri.conf.json` at compile time, injects scripts, hosts the system API, manages updating |
| `tauri-runtime` | Glue layer between Tauri and lower-level webview libraries |
| `tauri-macros` | Macros for context, handler and commands (uses `tauri-codegen`) |
| `tauri-utils` | Config parsing, platform triples, CSP injection, asset management |
| `tauri-build` | Applies macros at build time for `cargo` |
| `tauri-codegen` | Embeds, hashes and compresses assets and icons; generates the `Config` struct |
| `tauri-runtime-wry` | WRY-specific system interactions: printing, monitor detection, windowing |
| `@tauri-apps/api` | TypeScript/JS API (cjs + esm) using webview message passing |
| `tauri-bundler` | Builds installers for macOS, Windows, Linux |
| `tauri-cli` (cli.rs) / `@tauri-apps/cli` (cli.js) | CLI; cli.js wraps cli.rs via napi-rs |
| `create-tauri-app` | Project scaffolding |
| TAO | Window creation library, fork of winit, adds menu bar and system tray |
| WRY | Cross-platform webview rendering library; picks which webview is used |
| `tauri-action`, `tauri-vscode` | GitHub workflow for building binaries; VS Code extension |

Tauri is not a lightweight kernel wrapper and not a VM: it uses WRY and TAO to make OS calls directly. A plugin typically (1) gives Rust code a capability, (2) provides integration glue and (3) exposes a JS API. Tauri is licensed MIT or Apache-2.0.

## Process model

Read [references/concept/process-model.md](references/concept/process-model.md).

- **Core process**: the app entry point and the only component with full OS access. Creates and orchestrates windows, tray menus and notifications, routes every IPC message (one place to intercept, filter, manipulate), and should own global state such as settings and database connections.
- **WebView process**: renders HTML/CSS/JS using the OS webview library. Normal web tooling applies (e.g. Svelte + Vite). Sanitize user input, never keep secrets in the frontend, push business logic to the Core.
- Webview libraries are dynamically linked at runtime, not shipped in the executable: smaller binaries, but platform differences must be handled like cross-browser web development.
- Rationale: crash isolation and the Principle of Least Privilege; hand each process only the permissions it needs.

## Which webview (and version) each platform uses

Read [references/reference/webview-versions.md](references/reference/webview-versions.md) when judging whether a web platform feature (CSS, JS API) is available on a target.

- **Windows**: WebView2 (Chromium, Edge-based), self-updating. Supported on Windows 7+, preinstalled on Windows 11; the Tauri installer ensures it is installed on older versions.
- **Android**: system Android WebView (Chromium), not bundled; version depends on the device's selected WebView provider. Check it via the Android Web Inspector / Chrome DevTools or developer settings.
- **macOS / iOS**: WKWebView (WebKit). Updated only with OS updates, so unsupported macOS versions get no WebKit updates. Map OS version to Safari version with the table in the reference, then check caniuse.
- **Linux**: `webkit2gtk`; versions vary per distro, check the distro repositories. The reference lists Debian/Ubuntu versions and Safari equivalents.

WebKit version format: `$(SYSTEM_VERSION_PREFIX)$(MAJOR_VERSION).$(MINOR_VERSION).$(TINY_VERSION).$(MICRO_VERSION).$(NANO_VERSION)`; the prefix (e.g. `17` for macOS 12) only exists on macOS/iOS builds. To print the local macOS WebKit version run [scripts/macos-webkit-version.sh](scripts/macos-webkit-version.sh):

```shell
awk '/CFBundleVersion/{getline;gsub(/<[^>]*>/,"");print}' /System/Library/Frameworks/WebKit.framework/Resources/Info.plist
```

## Reducing app size

Read [references/concept/size.md](references/concept/size.md).

1. Add a release profile to `src-tauri/Cargo.toml` (stable toolchain recommended):

```toml
[profile.release]
codegen-units = 1 # Allows LLVM to perform better optimization.
lto = true # Enables link-time-optimizations.
opt-level = "s" # Prioritizes small binary size. Use `3` if you prefer speed.
panic = "abort" # Higher performance by disabling panic handlers.
strip = true # Ensures debug symbols are removed.
```

   `opt-level`: `3` for speed, `z` for size, `s` in between. Nightly adds `trim-paths = "all"` and `rustflags = ["-Cdebuginfo=0", "-Zthreads=8"]`.

2. Strip commands that no capability file allows:

```json
{
  "build": {
    "removeUnusedCommands": true
  }
}
```

   Gotchas: requires `tauri@2.4`, `tauri-build@2.1`, `tauri-plugin@2.1`, `tauri-cli@2.4`. It ignores ACLs added dynamically at runtime. List only the commands you use in the ACL instead of plugin `default` permission sets to maximize the effect. Under the hood the CLI sets `REMOVE_UNUSED_COMMANDS` to the `src-tauri` dir and `generate_handler!` drops unlisted commands; setting it manually is possible but an unstable implementation detail.

## About the project

- Philosophy ([references/about/philosophy.md](references/about/philosophy.md)): security first / defense in depth (choose which API endpoints ship, optional localhost server, randomized handles at runtime, ships binaries not ASAR files), polyglot not silos, honest open source (FSF-endorsed distros can include Tauri apps).
- Governance ([references/about/governance.md](references/about/governance.md)): Tauri Programme within the Commons Conservancy; Working Group made of Members, Board & Board Directors, Domains & Domain Leads, Teams; elections for Domain Leads in spring and fall, Board in summer.
- Trademark ([references/about/trademark.md](references/about/trademark.md)): marks TAURI, TAO, WRY. You may say your app uses TAURI but not imply endorsement; do not ship with the default icon; no domain names containing the marks; forks must remove logos and naming but keep the SPDX license; paid educational material needs explicit permission; compatible-product naming "XYZ for TAURI" has conditions.
- The Tauri Book ([references/about/book.md](references/about/book.md)): in progress, no release date; refunds via Open Collective.

## Reference map

| File | Read it when |
| --- | --- |
| [references/concept.md](references/concept.md) | Index of core concept pages (architecture, IPC, security, process model, size) |
| [references/concept/architecture.md](references/concept/architecture.md) | What each crate/tool does, TAO/WRY, plugins overview, license, SBOM |
| [references/concept/process-model.md](references/concept/process-model.md) | Core vs WebView process responsibilities, why multi-process |
| [references/concept/size.md](references/concept/size.md) | Cargo profile options explained, `removeUnusedCommands` details |
| [references/reference/webview-versions.md](references/reference/webview-versions.md) | WebView2/Android/WebKit versions; macOS-to-Safari/WebKit table (grep `^| ` rows or `^### ` for Linux, macOS sections) |
| [references/about.md](references/about.md) | Index of About pages |
| [references/about/philosophy.md](references/about/philosophy.md) | Security-first rationale, polyglot backends, open source stance |
| [references/about/governance.md](references/about/governance.md) | Working Group structure, elections, governance links |
| [references/about/trademark.md](references/about/trademark.md) | Whether a name, logo, domain, fork or tutorial use of TAURI is allowed |
| [references/about/book.md](references/about/book.md) | Status and topics of The Tauri Book |

## Examples

- [examples/cargo-size-profile-stable.toml](examples/cargo-size-profile-stable.toml): size-optimized `[profile.dev]`/`[profile.release]` for stable Rust.
- [examples/cargo-size-profile-nightly.toml](examples/cargo-size-profile-nightly.toml): nightly variant with `trim-paths` and `rustflags`.
- [examples/remove-unused-commands.tauri.conf.json](examples/remove-unused-commands.tauri.conf.json): `build.removeUnusedCommands` config.
- [scripts/macos-webkit-version.sh](scripts/macos-webkit-version.sh): print WKWebView's WebKit version on macOS.
