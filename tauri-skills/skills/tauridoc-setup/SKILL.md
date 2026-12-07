---
name: tauridoc-setup
description: Getting started with Tauri v2 - what Tauri is and why pick it (security, size, flexibility; e.g. vs Electron), installing prerequisites (Rust via rustup, Node.js, Xcode, Microsoft C++ Build Tools, WebView2, VBSCRIPT for MSI, webkit2gtk-4.1 and other Linux packages for Debian, Arch, Fedora and other distros), Android Studio/NDK/JAVA_HOME/ANDROID_HOME/NDK_HOME and iOS/Cocoapods setup, rustup mobile targets, scaffolding with create-tauri-app (npm/pnpm/yarn/bun/deno create tauri-app, cargo create-tauri-app), adding Tauri to an existing app with tauri init and @tauri-apps/cli, the src-tauri project structure (tauri.conf.json, lib.rs, main.rs, build.rs, capabilities/, icons/), dev server config (devUrl, beforeDevCommand, frontendDist), running tauri dev / tauri android dev / tauri ios dev, TAURI_DEV_HOST for physical iOS devices, --open for Xcode/Android Studio, .taurignore, --no-watch. Use whenever someone starts a new Tauri project, hits missing system dependencies, or cannot get the dev app to run.
---

# Tauri v2 setup: prerequisites, new project, dev loop

Tauri builds small, fast desktop (Linux, macOS, Windows) and mobile (Android, iOS) binaries from any frontend that compiles to HTML/JS/CSS, with Rust (plus Swift/Kotlin for plugins) as the backend. It uses the OS webview instead of bundling a browser, so a minimal app can be under 600KB. Getting started means: install system dependencies + Rust (+ Node.js if you use a JS frontend, + Android/iOS toolchains for mobile), scaffold with `create-tauri-app` or add Tauri to an existing frontend with `tauri init`, then iterate with `tauri dev`.

## Related skills

- **tauridoc-frontend** - framework-specific config (Vite, Next.js, Nuxt, Qwik, SvelteKit, Leptos, Trunk).
- **tauridoc-migration** - upgrading an existing Tauri 1.x or 2.0 beta project.
- **tauridoc-config** - every `tauri.conf.json` key (`build.devUrl`, `build.frontendDist`, ...).
- **tauridoc-cli** - full `tauri` CLI reference (`init`, `dev`, `icon`, `android`, `ios`) and environment variables.
- **tauridoc-debugging** - devtools, IDE debuggers, Linux graphics problems.
- **tauridoc-security** - what goes into `src-tauri/capabilities/`.
- **tauridoc-ipc** - calling Rust from the frontend with `invoke` once the app runs.
- **tauridoc-architecture** - TAO/WRY, process model, webview versions, app size.

## 1. Install prerequisites

Read [references/start/prerequisites.md](references/start/prerequisites.md) for the exact per-OS package lists.

- **Linux**: webkit2gtk 4.1 dev package + build tools. Debian:

```sh
sudo apt update
sudo apt install libwebkit2gtk-4.1-dev \
  build-essential \
  curl \
  wget \
  file \
  libxdo-dev \
  libssl-dev \
  libayatana-appindicator3-dev \
  librsvg2-dev
```

  Arch, Fedora, Gentoo, OSTree, openSUSE and Alpine have their own lists in the reference; NixOS points to the NixOS Wiki. Alpine containers ship no fonts (install e.g. `font-dejavu`) and musl builds may need `*-static` packages when linking fails.
- **macOS** (Catalina 10.15+): full Xcode (launch it once after install). Desktop-only: `xcode-select --install` is enough.
- **Windows** (7+): Microsoft C++ Build Tools with "Desktop development with C++"; WebView2 (preinstalled on Windows 10 1803+; otherwise the Evergreen Bootstrapper). MSI builds need the VBSCRIPT optional feature - `failed to run light.exe` means it is disabled.
- **Rust**:

```sh
curl --proto '=https' --tlsv1.2 https://sh.rustup.rs -sSf | sh
```

  On Windows use rustup from rust-lang.org or `winget install --id Rustlang.Rustup`, and make the MSVC toolchain the default (`rustup default stable-msvc`). Restart the terminal (sometimes the system) afterwards.
- **Node.js** (only for JS frontends): LTS from nodejs.org; `corepack enable` for pnpm/yarn.

### Mobile targets

Android: install Android Studio, then SDK Platform, Platform-Tools, NDK (Side by side), Build-Tools, Command-line Tools via the SDK Manager; set `JAVA_HOME`, `ANDROID_HOME`, `NDK_HOME` (macOS example):

```sh
export JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"
export ANDROID_HOME="$HOME/Library/Android/sdk"
export NDK_HOME="$ANDROID_HOME/ndk/$(ls -1 $ANDROID_HOME/ndk)"
rustup target add aarch64-linux-android armv7-linux-androideabi i686-linux-android x86_64-linux-android
```

Linux and Windows (PowerShell `SetEnvironmentVariable`) variants are in the reference.

iOS (macOS only, full Xcode required):

```sh
rustup target add aarch64-apple-ios x86_64-apple-ios aarch64-apple-ios-sim
brew install cocoapods
```

## 2. Create a project

Scaffold with `create-tauri-app` (full walkthrough: [references/start/create-project.md](references/start/create-project.md); short intro and "why Tauri": [references/start.md](references/start.md)):

```sh
sh <(curl https://create.tauri.app/sh)
```

Alternatives: `irm https://create.tauri.app/ps | iex` (PowerShell), `npm create tauri-app@latest`, `yarn create tauri-app`, `pnpm create tauri-app`, `deno run -A npm:create-tauri-app`, `bun create tauri-app`, or `cargo install create-tauri-app --locked` then `cargo create-tauri-app`.

Prompts: project name, identifier (e.g. `com.tauri-app.app`), frontend language (Rust / TypeScript-JavaScript / .NET), package manager, UI template (Vanilla, Vue, Svelte, React, Solid, Angular, Preact; Rust: Yew, Leptos, Sycamore; .NET: Blazor) and flavor. The docs recommend Vanilla + TypeScript + pnpm when unsure. Then:

```sh
cd tauri-app
pnpm install
pnpm tauri dev
```

With cargo only: `cargo install tauri-cli --version "^2.0.0" --locked` then `cargo tauri dev`.

### Add Tauri to an existing frontend (manual setup)

1. Have a frontend that can be served in a browser (e.g. `npm create vite@latest .`).
2. Install the CLI: `npm install -D @tauri-apps/cli@latest` (or `cargo install tauri-cli --version "^2.0.0" --locked`).
3. Note the dev server URL (Vite default `http://localhost:5173`).
4. Run `npx tauri init` (or `pnpm tauri init`, `cargo tauri init`, ...) and answer: app name, window title, web assets location, dev server URL, frontend dev command, frontend build command. This creates `src-tauri/`.
5. For Vite, stop it from watching `src-tauri` - see [examples/vite.config.ignore-src-tauri.ts](examples/vite.config.ignore-src-tauri.ts).
6. `npx tauri dev`.

## 3. Project structure

Details: [references/start/project-structure.md](references/start/project-structure.md).

- `src-tauri/tauri.conf.json` - main config and the marker the CLI uses to find the Rust project.
- `src-tauri/capabilities/` - capability files; commands must be allowed here to be callable from JS.
- `src-tauri/icons/` - output of `tauri icon`, referenced by `bundle > icon`.
- `src-tauri/build.rs` - calls `tauri_build::build()`.
- `src-tauri/src/lib.rs` - your Rust code and the mobile entry point (`#[cfg_attr(mobile, tauri::mobile_entry_point)]`); mobile builds compile the app as a library.
- `src-tauri/src/main.rs` - desktop entry, just calls `app_lib::run()` (`app_lib` = `[lib.name]` in Cargo.toml). Edit `lib.rs`, not `main.rs`.
- Tauri acts as a static web host: the frontend is built to static files first, then bundled into the Rust binary. A Rust-only app can use `src-tauri/` as the top-level project.

## 4. Develop

Read [references/develop.md](references/develop.md) for all package-manager variants, mobile device selection, Web Inspector steps and troubleshooting.

Dev server config in `tauri.conf.json` (use your framework's port and script):

```json
{
  "build": {
    "devUrl": "http://localhost:3000",
    "beforeDevCommand": "npm run dev"
  }
}
```

Without a bundler, point `build.frontendDist` at a folder containing `index.html` and the CLI serves it ([examples/tauri.conf.no-bundler.json](examples/tauri.conf.no-bundler.json)). That built-in server has no authentication or encryption - never use it on untrusted networks.

Run:

- Desktop: `npm run tauri dev` / `pnpm tauri dev` / `cargo tauri dev` ...
- Mobile: `npm run tauri [android|ios] dev`; pass a device name to skip the prompt (`npm run tauri ios dev 'iPhone 15'`); `--open` opens Xcode / Android Studio (keep the CLI process alive while the IDE is open); add `--host` for physical iOS devices.
- The first build takes several minutes; later builds are cached.
- `tauri dev` watches `src-tauri` and workspace crates and rebuilds/restarts; disable with `--no-watch`, or exclude paths via `.taurignore` (gitignore syntax, see [examples/.taurignore](examples/.taurignore)).

### Physical iOS devices and TAURI_DEV_HOST

The dev server must listen on the address in `TAURI_DEV_HOST` (public network address by default, or the device TUN address). To use the TUN address: open Xcode, connect the device via Window > Devices and Simulators, run `tauri ios dev --force-ip-prompt` and pick the IPv6 address ending in `::2`. Vite config: [examples/vite.config.mobile.js](examples/vite.config.mobile.js). `create-tauri-app` templates are already configured for this.

### Gotchas

- Web Inspector: right-click > Inspect, or `Ctrl+Shift+I` (Windows/Linux) / `Cmd+Option+I` (macOS). iOS uses Safari's Develop menu (enable "Show features for web developers"; on devices also Settings > Safari > Advanced > Web Inspector). Android uses `chrome://inspect` (enable Developer Mode + USB Debugging on physical devices).
- Xcode build phase errors: the phase runs the Tauri CLI without your shell PATH modifications, so Node version managers can break it.
- iOS asks for local network permission on first `tauri ios dev` - click Allow and restart the app.
- Tauri APIs only work inside the app window, not in a normal browser; use `tauri-invoke-http` if you need browser devtools.
- Commit `src-tauri/Cargo.lock`; never commit `src-tauri/target`.

## Reference map

| File | Read it when |
| --- | --- |
| [references/start.md](references/start.md) | Explaining what Tauri is, why use it (security, size, flexibility), TAO/WRY, the quick `create-tauri-app` commands. |
| [references/start/prerequisites.md](references/start/prerequisites.md) | Installing system deps per OS/distro, Rust, Node.js, Android Studio/NDK env vars, iOS targets/Cocoapods; MSVC toolchain; VBSCRIPT/`light.exe`. Headings: `grep -n '^##' references/start/prerequisites.md` (Linux, macOS, Windows, Rust, Node.js, Android, iOS). |
| [references/start/create-project.md](references/start/create-project.md) | `create-tauri-app` prompts and templates, starting the dev server per package manager, manual setup with `tauri init`. Headings: `grep -n '^##' references/start/create-project.md`. |
| [references/start/project-structure.md](references/start/project-structure.md) | What each file in `src-tauri/` does; why `lib.rs` vs `main.rs`. |
| [references/develop.md](references/develop.md) | `devUrl`/`beforeDevCommand`/`frontendDist`, `tauri dev` for desktop and mobile, `TAURI_DEV_HOST`, device selection, `--open`, Web Inspector on iOS/Android, Xcode troubleshooting, `.taurignore`, source control. Headings: `grep -n '^##' references/develop.md`. |

## Examples

- [examples/tauri.conf.dev-server.json](examples/tauri.conf.dev-server.json) - `build.devUrl` + `build.beforeDevCommand` for a framework dev server.
- [examples/tauri.conf.no-bundler.json](examples/tauri.conf.no-bundler.json) - plain HTML without a bundler, served by the Tauri CLI.
- [examples/vite.config.mobile.js](examples/vite.config.mobile.js) - Vite dev server honoring `TAURI_DEV_HOST` for physical iOS devices.
- [examples/vite.config.ignore-src-tauri.ts](examples/vite.config.ignore-src-tauri.ts) - stop Vite watching `src-tauri` after `tauri init`.
- [examples/.taurignore](examples/.taurignore) - exclude files from the `tauri dev` rebuild watcher.
