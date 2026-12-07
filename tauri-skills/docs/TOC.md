Index of the Tauri v2 docs mirrored from https://v2.tauri.app (173 pages). Each entry: doc path — page title, link to the local file, and a summary of what it covers. Crawled URL list: [_urls.md](_urls.md).

# start — What is Tauri?
File: [start.md](start.md)

Landing page introducing Tauri as a framework for building tiny, fast cross-platform desktop and mobile binaries with any web frontend plus Rust (and Swift/Kotlin) backend logic. Open this as the entry point for a developer new to Tauri who wants the big picture before diving into setup. Lists the `create-tauri-app` scaffolding commands for bash/PowerShell/fish/npm/yarn/pnpm/deno/bun/cargo and points to Project Structure, Frontend Configuration, and Plugins as next steps. Explains three core advantages: a Rust-based secure foundation (memory/thread/type safety, security audits), smaller app size via the OS's native webview (minimal app under 600KB), and flexible architecture (any frontend, `invoke` bindings, Swift/Kotlin plugin bindings). Names TAO (window creation) and WRY (webview rendering) as the underlying libraries Tauri builds on.

# start/prerequisites — Prerequisites
File: [start/prerequisites.md](start/prerequisites.md)

Covers every OS-level and toolchain dependency needed before creating a Tauri project; open when setting up a new machine or troubleshooting install/build failures. Walks through Linux system packages per distro (Debian apt, Arch pacman, Fedora dnf, Gentoo emerge, OSTree rpm-ostree, openSUSE zypper, Alpine apk — including musl static-lib linker errors and missing default fonts), macOS Xcode/Command Line Tools, and Windows Microsoft C++ Build Tools plus WebView2 plus the VBSCRIPT feature needed for MSI builds (`failed to run light.exe` fix). Then covers installing Rust via rustup (MSVC toolchain requirement on Windows, `rustup default stable-msvc`) and Node.js LTS (`corepack enable` for pnpm/yarn). Finishes with mobile target setup: Android (Android Studio, `JAVA_HOME`/`ANDROID_HOME`/`NDK_HOME` env vars, SDK Manager components, `rustup target add` for Android) and iOS (macOS-only, Xcode, rustup iOS targets, Homebrew, CocoaPods).

# start/create-project — Create a Project
File: [start/create-project.md](start/create-project.md)

Explains the two ways to scaffold a Tauri app: the `create-tauri-app` utility (templates for vanilla, Vue, Svelte, React, SolidJS, Angular, Preact, Yew, Leptos, Sycamore) and manual setup by adding the Tauri CLI to an existing frontend. Read right after installing prerequisites to actually generate a runnable project. Shows the interactive prompts (project name, identifier, frontend language — Rust/TypeScript-JavaScript/.NET, package manager, UI template/flavor) and how to run `<pm> tauri dev` to launch the dev window. The manual-setup section covers `npm install -D @tauri-apps/cli@latest`, the `tauri init` prompts (app name, window title, web asset dir, dev server URL, dev/build commands), and configuring `vite.config.ts` `server.watch.ignored` to exclude `src-tauri`. Ends with links to Project Structure, Frontend Configuration, the CLI reference, and develop/plugin guides.

# start/project-structure — Project Structure
File: [start/project-structure.md](start/project-structure.md)

Describes the standard on-disk layout of a Tauri project: a top-level JS project (`package.json`, `index.html`, `src/`) plus a `src-tauri/` Rust crate. Open this to understand what each generated file does right after scaffolding a project. Details `tauri.conf.json` as the main config file (app identifier, dev server URL, see develop/configuration-files), `capabilities/` as the default folder Tauri reads capability/permission files from (security/capabilities), `icons/` as the output of the `tauri icon` CLI command referenced by `bundle > icon`, `build.rs` calling `tauri_build::build()`, and the `lib.rs`/`main.rs` split — the mobile entry point lives in `lib.rs` via `#[cfg_attr(mobile, tauri::mobile_entry_point)]` and `main.rs` just calls `app_lib::run()` (edit `lib.rs`, not `main.rs`; `app_lib` maps to `[lib.name]` in Cargo.toml). Notes Tauri behaves like a static web host: the JS project compiles to static files that the Rust project then bundles.

# start/frontend — Frontend Configuration
File: [start/frontend.md](start/frontend.md)

Index/checklist page for wiring any frontend framework into Tauri. Consult first when integrating a new or existing frontend, or when deciding whether a framework needs extra config beyond its defaults. States Tauri only supports SSG/SPA/MPA output (no SSR), requires a dev server reachable on an internal IP for mobile device testing, and expects a clean client-server API relationship rather than hybrid SSR solutions. Links out to framework-specific guides for JavaScript (Next.js, Nuxt, Qwik, SvelteKit, Vite — recommended for React/Vue/Svelte/Solid/plain JS-TS) and Rust (Leptos, Trunk); frameworks not listed likely need no extra configuration.

# start/frontend/vite — Vite
File: [start/frontend/vite.md](start/frontend/vite.md)

Configuration guide for Vite (accurate as of Vite 8), the recommended default build tool for SPA frameworks and plain JS/TS. Use when setting up or debugging a Vite-based Tauri frontend, especially dev-server/HMR or asset-path issues. Checklist: set `frontendDist` to `../dist` in `tauri.conf.json`, and use `process.env.TAURI_DEV_HOST` as the dev server host for iOS physical devices. Shows the full `tauri.conf.json` build block (`beforeDevCommand`, `beforeBuildCommand`, `devUrl`, `frontendDist`) per package manager, and a `vite.config.js` example covering `clearScreen: false`, a fixed/strict port 5173, conditional `host`/`hmr` for mobile, `watch.ignored` for `src-tauri`, `envPrefix` (`VITE_`, `TAURI_ENV_*`), and build `target`/`minify`/`sourcemap` tuned by `TAURI_ENV_PLATFORM`/`TAURI_ENV_DEBUG`.

# start/frontend/nextjs — Next.js
File: [start/frontend/nextjs.md](start/frontend/nextjs.md)

Configuration guide for integrating Next.js (accurate as of 14.2.3) as a statically exported frontend. Open when a project uses Next.js and needs its output made compatible with Tauri's static-host model. Checklist: set `output: 'export'` in `next.config.mjs` since Tauri doesn't support SSR, and point `frontendDist` at the `out` directory. Shows the `tauri.conf.json` build config (`devUrl` http://localhost:3000), the Next config needed (`images.unoptimized: true` for the Image component in SSG mode, `assetPrefix` keyed off `TAURI_DEV_HOST` for dev), and the `package.json` scripts (`next dev`/`build`/`start`/`lint` plus a `tauri` script).

# start/frontend/nuxt — Nuxt
File: [start/frontend/nuxt.md](start/frontend/nuxt.md)

Configuration guide for integrating Nuxt (accurate as of 4.2) as a static-generated Vue frontend. Use when scaffolding or fixing a Nuxt-based Tauri app, particularly SSR-disable or mobile dev-server discoverability issues. Checklist: disable SSR with `ssr: false` (Tauri has no SSR support), keep the default `frontendDist: ../dist`, build via `nuxi build`/`npm run generate`, and optionally set `telemetry: false`. Shows the `tauri.conf.json` build block and a `nuxt.config.ts` example covering `devtools`, `devServer.host: '0'` for iOS device discovery, nested `vite` options (`clearScreen: false`, `envPrefix: ['VITE_', 'TAURI_']`, `server.strictPort`), and `ignore: ['**/src-tauri/**']` to avoid EMFILE watch errors.

# start/frontend/qwik — Qwik
File: [start/frontend/qwik.md](start/frontend/qwik.md)

Step-by-step guide to creating a new Tauri app with the Qwik framework using SSG. Follow this when starting a fresh Qwik+Tauri project rather than retrofitting an existing one. Walks through `npm create qwik@latest`, installing the Qwik `static adapter` (`qwik add static`), adding `@tauri-apps/cli@latest`, running `tauri init`, the resulting `tauri.conf.json` build block (`devUrl` http://localhost:5173, `frontendDist: ../dist`, `beforeDevCommand`/`beforeBuildCommand`), and `tauri dev` to launch the app. Checklist notes Tauri requires SSG (no server-based solutions) and `dist/` as `frontendDist`.

# start/frontend/sveltekit — SvelteKit
File: [start/frontend/sveltekit.md](start/frontend/sveltekit.md)

Configuration guide for SvelteKit (accurate as of SvelteKit 2.20.4/Svelte 5.25.8) using `adapter-static`. Read when setting up SvelteKit with Tauri or debugging `load` functions that can't reach Tauri APIs during prerendering. Checklist: install `@sveltejs/adapter-static`, use SSG or SPA (SPA without prerendering is recommended so `load` functions only run in the webview with Tauri API access), and set `frontendDist` to `build/`. Shows the `tauri.conf.json` build block, the `svelte.config.js` adapter setup with `fallback: 'index.html'`, and disabling SSR globally via `export const ssr = false` in a root `src/routes/+layout.ts` so window-dependent Tauri APIs can be used safely.

# start/frontend/leptos — Leptos
File: [start/frontend/leptos.md](start/frontend/leptos.md)

Configuration guide for Leptos (accurate as of 0.6), a Rust-based web framework, paired with Trunk as the bundler. Use when building an all-Rust Tauri frontend rather than a JS framework. Checklist: use SSG (no server-based solutions), set `serve.ws_protocol = "ws"` in `Trunk.toml` so hot-reload works for mobile development, and enable `app.withGlobalTauri: true` so Tauri APIs are exposed on `window.__TAURI__` for `wasm-bindgen` import. Shows the `tauri.conf.json` build block (`trunk serve`/`trunk build`, `devUrl` http://localhost:1420, `frontendDist: ../dist`) and the matching `Trunk.toml` (`build.target`, `watch.ignore` for `src-tauri`, `serve.port`/`open`/`ws_protocol`).

# start/frontend/trunk — Trunk
File: [start/frontend/trunk.md](start/frontend/trunk.md)

Configuration guide for Trunk (accurate as of 0.17.5), a WASM web-app bundler for Rust, as a generic Tauri frontend build tool distinct from the Leptos-specific guide. Use for any Rust/WASM frontend built with Trunk that isn't necessarily Leptos. Checklist mirrors the Leptos guide: SSG only, `serve.ws_protocol = "ws"` for mobile hot-reload, and `withGlobalTauri: true` for `window.__TAURI__` access via `wasm-bindgen`. Shows the `tauri.conf.json` build block (`devUrl` http://localhost:8080, `frontendDist: ../dist`) and `Trunk.toml` (`watch.ignore` for `src-tauri`, `serve.ws_protocol`).

# start/migrate — Upgrade & Migrate
File: [start/migrate.md](start/migrate.md)

Short index page linking to the two migration guides: upgrading from Tauri 1.0, and migrating from the Tauri 2.0 beta to the 2.0 release. Use as a starting point to pick the right migration path based on which version an existing app is currently on.

# start/migrate/from-tauri-1 — Upgrade from Tauri 1.0
File: [start/migrate/from-tauri-1.md](start/migrate/from-tauri-1.md)

The full, detailed guide for porting a Tauri 1.0 app to Tauri 2.0 — the largest reference in the docs for upgrading a legacy project. Open this whenever migrating an existing v1 codebase; read the whole page even when using the automated `tauri migrate` CLI command, since it doesn't cover everything on its own. Covers preparing the crate for mobile (Cargo `[lib]` crate-type, splitting `main.rs` into `lib.rs` with `#[cfg_attr(mobile, tauri::mobile_entry_point)]` and a thin `main.rs` calling `app_lib::run()`), then an exhaustive changelog: `tauri.conf.json` key renames (`package`→top-level, `tauri`→`app`, `allowlist` removed, `distDir`→`frontendDist`, `devPath`→`devUrl`, bundle/tray/pattern moves), Cargo feature changes, removed Rust modules (`api::dialog`, `api::file`, `api::http`, `api::path`, `api::process`, clipboard/CLI/global-shortcut managers) replaced by individual plugins, JS API module renames (`@tauri-apps/api/tauri`→`/core`, plugin packages for cli/clipboard/dialog/fs/global-shortcut/http/os/notification/process/shell/updater), renamed `TAURI_*` env vars, the redesigned event system (`emit`/`emit_to`/`listen_any`), `Window`→`WebviewWindow` for multiwebview support, and the Windows origin URL change (`https://tauri.localhost`→`http://tauri.localhost`, `useHttpsScheme`). The "Detailed Migration Steps" section gives concrete before/after code for each plugin migration (CLI, clipboard, dialog, fs, global-shortcut, http, notification, menu via `MenuBuilder`/`MenuItemBuilder`/`SubmenuBuilder`, OS, process, shell/sidecar, tray-icon via `TrayIconBuilder`, updater, path via `Manager::path`, window API) and explains the new ACL-based permissions/capabilities system replacing the v1 allowlist.

# start/migrate/from-tauri-2-beta — Upgrade from Tauri 2.0 Beta
File: [start/migrate/from-tauri-2-beta.md](start/migrate/from-tauri-2-beta.md)

Guide for moving a Tauri 2.0-beta app to the 2.0 release candidate/stable — use this only for apps already on a 2.0 beta, not v1. Covers running `tauri migrate` via npm/yarn/pnpm/cargo to automate most of the process, then two manual breaking changes: prefixing capability permission identifiers with `core:` (or switching to the new `core:default` permission set) per the capabilities PR, and the built-in dev server no longer being exposed network-wide — it now tunnels to devices directly, with a `TAURI_DEV_HOST`-based Vite config replacing the old `TAURI_ENV_PLATFORM`/`internal-ip`-package approach. Also mentions `tauri ios dev --force-ip-prompt` for connecting to a physical iOS device's TUN address.

# concept — Core Concepts
File: [concept.md](concept.md)

Landing/index page for Tauri's core-concepts section, linking to Architecture, Inter-Process Communication, Security, Process Model, and App Size. Use as a jumping-off point when trying to understand how Tauri works internally rather than just how to use it.

# concept/architecture — Tauri Architecture
File: [concept/architecture.md](concept/architecture.md)

Explains what Tauri is (a polyglot toolkit combining Rust and OS webviews) and is not (not a kernel wrapper, not a VM), and maps the whole ecosystem of crates and tools. Open this to understand which crate or package is responsible for what, or before contributing to Tauri internals. Walks through the `tauri` crate (reads `tauri.conf.json`, handles script injection, hosts the system API, manages updates), `tauri-runtime`, `tauri-macros`, `tauri-utils` (config parsing, CSP injection, asset management), `tauri-build`, `tauri-codegen`, and `tauri-runtime-wry`; the JS/TS `api` package, `tauri-bundler`, `cli.rs`/`cli.js`, and `create-tauri-app`. Also covers the upstream TAO (window creation) and WRY (webview rendering) crates, additional tooling (`tauri-action` CI, `tauri-vscode`), what a plugin does (Rust functionality + integration glue + JS API), example plugins (`tauri-plugin-fs`, `-sql`, `-stronghold`), and licensing (MIT/Apache-2.0, SBOM link).

# concept/inter-process-communication — Inter-Process Communication
File: [concept/inter-process-communication.md](concept/inter-process-communication.md)

Explains Tauri's IPC model: asynchronous message passing between the Core and WebView processes, safer than shared memory since the recipient can reject malicious requests. Read this to understand how the frontend and Rust backend talk to each other before writing commands or events. Details the two primitives — Events (fire-and-forget, emitted by both Frontend and Core, gated by event permissions) and Commands (the `invoke` FFI-like API, JSON-RPC-like serialization; arguments and return values must be JSON-serializable). Links to the Brownfield and Isolation IPC-pattern sub-pages for deeper detail.

# concept/inter-process-communication/brownfield — Brownfield Pattern
File: [concept/inter-process-communication/brownfield.md](concept/inter-process-communication/brownfield.md)

Describes Tauri's default IPC security pattern, designed to be maximally compatible with existing frontend code and requiring no configuration. Read this to confirm default behavior or to explicitly set `app.security.pattern.use: "brownfield"` in `tauri.conf.json`. Notes there are no additional configuration options for this pattern and briefly explains the "brownfield" naming (compatible with existing browser behavior, not legacy systems).

# concept/inter-process-communication/isolation — Isolation Pattern
File: [concept/inter-process-communication/isolation.md](concept/inter-process-communication/isolation.md)

Describes the Isolation pattern, a security-hardening IPC pattern that injects a sandboxed `<iframe>` "Isolation application" to intercept, validate, and modify frontend-to-Core IPC messages before they're encrypted (AES-GCM via SubtleCrypto) and forwarded. Consult when hardening an app against malicious or compromised frontend dependencies ("Development Threats"), or when weighing its performance cost against the Brownfield default. Covers why/when to use it, the step-by-step message flow, performance implications (per-run generated keys, negligible overhead, entropy considerations for headless/WebDriver testing such as `haveged`), a platform limitation (external files don't load in sandboxed iframes on Windows, so scripts are inlined at build time and ES Modules aren't supported), and a full worked example: creating `dist-isolation/index.html`/`index.js` with `window.__TAURI_ISOLATION_HOOK__`, then setting `app.security.pattern.use: "isolation"` with `options.dir` pointing at the isolation app in `tauri.conf.json`.

# concept/process-model — Process Model
File: [concept/process-model.md](concept/process-model.md)

Explains Tauri's multi-process architecture (similar to Electron/modern browsers) and why it improves resilience, performance, and security via the Principle of Least Privilege. Read this to understand the split between the Core process and WebView process(es) before reasoning about security boundaries or state management. The Core process is the only component with full OS access; it creates/orchestrates windows, tray menus, and notifications, routes all IPC centrally, and should own global state (settings, DB connections) so it isn't exposed to the Frontend. WebView processes render HTML/CSS/JS using the OS-provided webview (WebView2 on Windows, WKWebView on macOS, webkitgtk on Linux), are dynamically linked rather than bundled (keeping binaries small), and require standard web security practices (input sanitization, no secrets in the frontend).

# concept/size — App Size
File: [concept/size.md](concept/size.md)

Practical guide to shrinking Tauri binaries beyond the already-small default. Open when optimizing release build size or investigating bloated binaries. Gives a `src-tauri/Cargo.toml` `[profile.release]` recipe (`codegen-units = 1`, `lto = true`, `opt-level = "s"`, `panic = "abort"`, `strip = true`, plus nightly-only `trim-paths = "all"` and `rustflags` like `-Cdebuginfo=0`/`-Zthreads=8`) with a reference table explaining each Cargo profile option (`incremental`, `codegen-units`, `lto`, `opt-level`, `panic`, `strip`, `rpath`, `trim-paths`, `rustflags`). Also documents the `build.removeUnusedCommands` config key in `tauri.conf.json` (requires `tauri@2.4`+, `tauri-build@2.1`, `tauri-plugin@2.1`, `tauri-cli@2.4`), which strips commands not present in the capability/ACL files from the generated `generate_handler`, including the caveat about not accounting for dynamically-added ACLs and the internal `REMOVE_UNUSED_COMMANDS` env var.

# about — About Tauri
File: [about.md](about.md)

Short index page for the project's non-technical background: philosophy, governance, and trademark policy. Points readers wanting a technical overview instead toward the `start` section. Use as a jumping-off point for organizational or legal questions rather than development questions.

# about/philosophy — Tauri Philosophy
File: [about/philosophy.md](about/philosophy.md)

Describes Tauri's guiding principles rather than its APIs: security-first design (defense in depth, choosing which API endpoints to ship, no bundled ASAR-equivalent, randomized runtime handles), a polyglot approach to avoid single-language "silos" (Rust today, with C-interop-based backends like Go/Nim/Python/C# envisioned for the future), and "honest open source" (FLOSS-compatible, eligible for FSF-endorsed GNU/Linux distributions). Useful context when explaining why Tauri is architected the way it is, e.g. for design discussions or comparisons to Electron.

# about/governance — Tauri Governance
File: [about/governance.md](about/governance.md)

Explains the organizational structure of the Tauri Programme within the Commons Conservancy: the Tauri Working Group composed of Working Group Members, the Tauri Board & Board Directors (central decision-making body), Domains & Domain Leads (area-of-interest leadership), and Teams (contributor groups executing specific tasks). Read this to understand who makes decisions, how to become a Board Director or Domain Lead (spring/fall Domain elections, summer Board elections), or where to find the Social Contract, Code of Conduct, and Programme Statutes (linked via the `governance-and-guidance` GitHub repo).

# about/trademark — Trademark Guidelines
File: [about/trademark.md](about/trademark.md)

The legal policy governing use of the TAURI, TAO, and WRY word marks and logos, maintained by the Tauri Programme within the Commons Conservancy. Consult before publishing anything referencing the Tauri name or logo commercially — apps, plugins/templates, forks, compatibility claims, user groups, or paid educational content (books/courses require explicit licensing permission). Covers general rules (no misleading use, no confusingly similar names like "Tauri Wallet App"), acceptable uses for applications/plugins/templates, rules for forks (must strip logos, may keep word marks with attribution), naming compatible products, domain-name restrictions, and exact display rules (®/™ symbols, non-pluralized, adjective-only usage, unmodified logos), plus links to the Brand Guidelines PDF and Logopack ZIP assets.

# about/book — The Tauri Book
File: [about/book.md](about/book.md)

Announcement/status page for an in-progress book by Tauri co-founders Daniel and Lucas, covering Tauri's history, design decisions, and its philosophy around privacy, security, and sustainability, including why Rust was chosen and why binary review matters. Currently delayed with no release date; mentions a refund path via Open Collective for GitHub Sponsors/Open Collective donors. Low priority for developers looking for technical docs — mainly useful to point users asking about the book's status or Tauri's history/background.

# security — Security
File: [security.md](security.md)

High-level overview of Tauri's security model and the entry point into the whole security section. Explains trust boundaries between the Rust core (full system access) and frontend code in the WebView (only IPC-exposed access, gated by capabilities), with a diagram of the IPC layer. Covers why Tauri relies on the OS-provided WebView instead of bundling one (faster security patch rollout vs. bundled-runtime update lag), links out to Permissions, Scopes, Capabilities, Runtime Authority, CSP, and the ecosystem/lifecycle/future-work pages, and ends with the coordinated disclosure process (security@tauri.app, GitHub Vulnerability Disclosure). Read this first for the mental model before diving into any specific security mechanism.

# security/permissions — Permissions
File: [security/permissions.md](security/permissions.md)

Explains permissions, the unit that describes which commands and scopes are exposed to the frontend. Shows the TOML permission format (`[[permission]]`, `identifier`, `description`, `commands.allow`/`deny`, `permission.scope.allow`/`deny`), identifier naming rules (`<name>:default`, `<name>:<command-name>`, ASCII lowercase, 116-char limit), and how permissions must be referenced by a capability to take effect. Documents the plugin vs. application directory layout (`permissions/<identifier>.toml`, `capabilities/`), the special auto-added `default` permission, and permission sets (`[[set]]`) for grouping/extending permissions (e.g. combining `fs:read-files` + `fs:scope-home` + `fs:allow-mkdir`). Open this when defining or extending what commands a plugin or app exposes.

# security/scope — Command Scopes
File: [security/scope.md](security/scope.md)

Describes scopes, the mechanism for restricting *which* resources (paths, URLs, etc.) an allowed command can touch, separate from whether the command is allowed at all. Key rule: `deny` scopes always supersede `allow` scopes, and enforcement is the responsibility of the command implementation, not the framework. Walks through the `fs` plugin's glob-based scope type with real examples (`scope-applocaldata-recursive`, platform-specific `deny-webview-data-linux`/`-windows` protecting `$APPLOCALDATA`/`EBWebView`), and shows merging allow+deny permissions into reusable `[[set]]` combinations like `deny-default` and `scope-applocaldata-reasonable`. Read this when a plugin command needs fine-grained, path- or URL-level access control beyond simple allow/deny.

# security/capabilities — Capabilities
File: [security/capabilities.md](security/capabilities.md)

Central reference for capabilities, the JSON/TOML files (in `src-tauri/capabilities/`) that bind permissions to specific windows/webviews. Covers the capability file shape (`identifier`, `description`, `windows`, `permissions`), referencing capabilities from `app.security.capabilities` in `tauri.conf.json` (inline or by identifier), the `platforms` field for OS-specific capabilities (desktop vs. `iOS`/`android`), and `remote.urls` for granting API access to remote origins with a caution about iframe/window ambiguity on Linux and Android. Also documents `AppManifest::commands` in `build.rs`, security boundaries (what capabilities do and do not protect against — e.g. not malicious Rust code or 0-days), the window-label vs. window-title warning, JSON schema autocompletion setup, and a link to the Core Permissions reference. This is the page to open whenever you're deciding what a given window is allowed to call.

# security/runtime-authority — Runtime Authority
File: [security/runtime-authority.md](security/runtime-authority.md)

Very short page describing the Runtime Authority, the part of Tauri Core that holds all permissions, capabilities, and scopes in memory and enforces them on every IPC invoke. Explains the request flow: when a command is invoked from the webview, the runtime authority checks the origin against capabilities, injects any applicable scope into the invoke request, then forwards it to the real command — or denies the request outright if the origin isn't authorized, so the command function is never called. Useful for understanding *where* and *when* capability/scope enforcement actually happens at runtime, as background before debugging a "not allowed" IPC error.

# security/csp — Content Security Policy (CSP)
File: [security/csp.md](security/csp.md)

Documents how Tauri restricts the Content Security Policy of app HTML pages to mitigate XSS and similar attacks. Local scripts are hashed automatically and styles/external scripts get a cryptographic nonce injected at compile time, but CSP is only enforced if you set it in `tauri.conf.json` under `csp` (e.g. `app.security.csp`). Shows an example config with `default-src`, `connect-src` (`ipc:`), `font-src`, `img-src` (`asset:`, `http://asset.localhost`), and `style-src` keys, plus a tip to add `'wasm-unsafe-eval'` to `script-src` for Rust/WASM frontends, and a caution against loading remote/CDN scripts. Open this when configuring or debugging blocked resource loads caused by CSP.

# security/http-headers — HTTP Headers
File: [security/http-headers.md](security/http-headers.md)

Covers the `app.security.headers` config option (since Tauri 2.1.0) for attaching custom HTTP response headers to webview responses (not IPC or CSP, which is configured separately). Lists the allowed header names (`Access-Control-Allow-*`, `Cross-Origin-Embedder-Policy`, `Cross-Origin-Opener-Policy`, `Cross-Origin-Resource-Policy`, `Permissions-Policy`, `Timing-Allow-Origin`, `X-Content-Type-Options`, dev-only `Tauri-Custom-Header`, etc.), and the string/array/key-value/null composition rules for header values. Includes a full `tauri.conf.json` example plus the resulting raw HTTP response, and a per-framework guide for mirroring the same headers in dev servers (Vite-based frameworks via `vite.config.ts`, Angular via `angular.json`, Nuxt via `nuxt.config.ts`, Next.js via `next.config.js`, and Rust Yew/Leptos via `Trunk.toml`), since Tauri can't inject headers into a framework's own dev server.

# security/asset-protocol — Asset protocol scope
File: [security/asset-protocol.md](security/asset-protocol.md)

Deep-dive on `app.security.assetProtocol` (`enable` + `scope`), the config controlling which filesystem paths the `asset:` custom protocol (used by `convertFileSrc`) may serve. Explains the `FsScope` type in both array form (allow-only globs) and object form (`allow`/`deny`/`requireLiteralLeadingDot`), and the important Unix gotcha: `requireLiteralLeadingDot` defaults to `true`, so `**` globs silently skip dot-prefixed segments like `.cache` unless you either name the segment literally or set the flag to `false`. Recommends `**/*` over bare `**`, shows a maximally-permissive (use-with-care) config, covers persisting user-picked paths at runtime with the `persisted-scope` plugin's `protocol-asset` Cargo feature, and ends with a troubleshooting table for errors like "asset protocol not configured to allow the path." Go here specifically for asset-loading permission errors, as distinct from general command scopes.

# security/ecosystem — Tauri Ecosystem Security
File: [security/ecosystem.md](security/ecosystem.md)

Short page describing how the Tauri organization secures its own GitHub-hosted development process: automated but human-reviewed GitHub Actions build pipelines, mandatory signed commits on core repositories, required maintainer approval on all merged PRs plus default security checks, and the release process (crate/npm security audits, changelog generation, artifact creation, draft review before publishing). Useful background if you're evaluating Tauri's own supply-chain trustworthiness or writing a similar process for your own project.

# security/lifecycle — Application Lifecycle Threats
File: [security/lifecycle.md](security/lifecycle.md)

Broad threat-modeling guide organized by stage of the app lifecycle, with concrete "you SHOULD" recommendations at each stage. **Upstream threats**: keep Tauri/rustc/nodejs updated, vet dependencies with `npm audit`/`cargo audit`, `cargo-vet`, `cargo crev`, `cargo supply-chain`, prefer pinned git revisions for critical deps. **Development threats**: the built-in dev server is unauthenticated/unencrypted and exposes your frontend to the local network (use mTLS or a trusted network only), plus general machine-hardening advice and source-control access control/signed commits. **Buildtime threats**: trusting CI/CD providers, pinning third-party Action versions, signing binaries, and the current unreliability of reproducible builds in Rust and frontend bundlers. **Distribution threats**: protecting the manifest/build/hosting servers (mentions CrabNebula Cloud as a hosted option). **Runtime threats**: CSP and capabilities as the main webview-compromise mitigations, plus a pointer to vulnerability reporting. Read this for a checklist-style security review of a real production app.

# security/future — Future Work
File: [security/future.md](security/future.md)

Describes security areas the Tauri team wants to invest in but hasn't fully solved yet: binary analysis / SBOM generation (`cargo-auditable` for Rust deps, no equivalent tooling yet for extracting and auditing bundled frontend assets), easier interception of webview traffic for pentesting proxies like Burp Suite, ZAP, or Caido, further WebView sandboxing/hardening research, and building fuzzing infrastructure (mock runtimes, `libAFL` integration) across Tauri's many OS/architecture targets. Useful for understanding current gaps in Tauri's security tooling rather than as an implementation guide, and as a pointer for contributors interested in these areas.

# learn — Learn
File: [learn.md](learn.md)

Index/landing page for the Learn section's end-to-end tutorials. Links to the three permissions/capabilities labs (Using Plugin Permissions, Capabilities for Different Windows and Platforms, Writing Plugin Permissions) and the feature tutorials (Splashscreen, Node.js as a Sidecar, Multi-Window on Mobile, File Associations on Mobile), plus a "More Resources" section of community-contributed books, guides, and video tutorials not hosted on the official docs. Use this as a jumping-off point to find the right hands-on tutorial rather than for its own content.

# learn/splashscreen — Splashscreen
File: [learn/splashscreen.md](learn/splashscreen.md)

Hands-on lab building a splashscreen: a second window shown at startup while the hidden `main` window finishes setup, then closed once setup completes. Walks through registering `main` (`"visible": false`) and `splashscreen` windows in `tauri.conf.json`, creating a `/splashscreen` page, faking slow startup work on the frontend (`setTimeout`) and backend (Tokio's async `sleep`, added via `cargo add tokio -F time` — with a warning against `std::thread::sleep` in async code, which blocks the whole executor thread), tracking completion in a `Mutex<SetupState>`-managed state, and a `set_complete` command that closes the splashscreen and shows `main` once both tasks report done. Ends with a "Discuss" section questioning whether a splashscreen is even the right UX choice. Open this for a literal copy-pasteable splashscreen implementation.

# learn/system-tray — System Tray
File: [learn/system-tray.md](learn/system-tray.md)

Tutorial for adding a system tray icon and menu. Covers enabling the `tray-icon` Cargo feature, creating a tray icon with `TrayIcon.new` (JS) or `TrayIconBuilder` (Rust), reusing the app's default window icon, attaching a click menu (`menuOnLeftClick` / `show_menu_on_left_click(false)` to control left-click behavior), handling menu item clicks via per-item `action` callbacks or `on_menu_event`/`TrayIconBuilder::on_menu_event`, and listening to raw tray mouse events (Click, DoubleClick, Enter, Move, Leave via `TrayIconEvent`) — noting these mouse events are unsupported on Linux. Cross-references the Window Menu page for deeper menu-building detail. Open this when adding tray-icon functionality to a desktop app.

# learn/window-customization — Window Customization
File: [learn/window-customization.md](learn/window-customization.md)

Practical guide to customizing window chrome, centered on building a custom titlebar. Covers setting `decorations: false` in `tauri.conf.json`, the capability permissions needed (`core:window:allow-close`, `-minimize`, `-toggle-maximize`, `-start-dragging`, with a table of what each enables), the HTML/CSS for a custom titlebar bar with minimize/maximize/close buttons, wiring buttons to `getCurrentWindow()` methods in JS, the `data-tauri-drag-region` attribute (and that it only applies to the element it's directly on, plus a manual `window.startDragging()` alternative for custom drag logic), and a macOS-specific recipe for a transparent titlebar with a custom window background color using `TitleBarStyle::Transparent` and the `objc2-app-kit` crate's `NSColor`/`NSWindow`. Go here for any titlebar/decoration customization task.

# learn/window-menu — Window Menu
File: [learn/window-menu.md](learn/window-menu.md)

Comprehensive guide to native application menus attached to a window or tray (desktop only). Covers building a base-level menu with `Menu.new`/`MenuBuilder` (text items, check items, separators, disabled items), applying it with `setAsAppMenu`/`app.set_menu`, handling clicks via item-level `action` callbacks or `on_menu_event`, building multi-level menus with `Submenu`/`SubmenuBuilder` (including the macOS quirk that top-level items are ignored and the first submenu becomes the About-menu slot, plus submenu icons since Tauri 2.8.0), using built-in `PredefinedMenuItem`s (Copy, Undo, Redo, Cut, Paste, SelectAll, Separator), and dynamically updating menu item text, icon, checked state, and accelerators after creation. Notes the `image-png`/`image-ico` Cargo feature requirement for icon-based menu items. The most detailed reference for anything menu-related.

# learn/sidecar-nodejs — Node.js as a sidecar
File: [learn/sidecar-nodejs.md](learn/sidecar-nodejs.md)

Desktop-only tutorial for packaging a Node.js program as a self-contained binary and running it as a Tauri sidecar without requiring end users to have Node installed. Uses `pkg`/`@yao-pkg/pkg` to compile a small `process.argv`-driven, stdout-writing Node script into a binary, renames it to the Tauri sidecar naming convention (`my-sidecar-<target-triple>`, using `rustc --print host-tuple`) into `src-tauri/binaries`, registers it under `bundle.externalBin` in `tauri.conf.json`, and configures the `shell:allow-execute` capability with `sidecar: true` and an `args` allowlist. Shows invoking the sidecar from JS via `Command.sidecar(...)` (`@tauri-apps/plugin-shell`) and from Rust via `ShellExt::sidecar`. Prerequisite reading is the general sidecar guide; this page is the concrete Node.js walkthrough.

# learn/mobile-multiwindow — Multi-Window on Mobile
File: [learn/mobile-multiwindow.md](learn/mobile-multiwindow.md)

Covers enabling multiple simultaneous windows on Android (via Activity Embedding, requires Android 12L/API 32+) and iOS (via UIScene, requires iOS 13+, effectively an iPad/Stage Manager feature — on phones a new window pushes onto the back stack on Android or replaces the current UI on iOS). Requires the `core:webview:allow-create-webview-window` capability. Android setup involves adding AndroidX `window`/`startup-runtime` dependencies, creating a `TauriActivity` subclass per window type, registering it plus an activity-embedding property and a `SplitInitializer` in `AndroidManifest.xml`, and defining `SplitPairRule`/`SplitPairFilter` XML (`splitRatio`, `splitMinWidthDp`, etc.). iOS setup involves an `Info.ios.plist` with `UIApplicationSupportsMultipleScenes`, handling `RunEvent::SceneRequested` to build new windows, and a `"main-*"` wildcard capability pattern for dynamically-labeled scene windows. Also documents `activityName`/`createdByActivityName` and `requestedBySceneIdentifier` window-creation options and their `activityName()`/`sceneIdentifier()` getters.

# learn/mobile-file-associations — File Associations on Mobile
File: [learn/mobile-file-associations.md](learn/mobile-file-associations.md)

Explains registering a Tauri app as a file-type handler on Android (intent filters, auto-generated in `AndroidManifest.xml`) and iOS (`CFBundleDocumentTypes`/`UTExportedTypeDeclarations` in `Info.plist`). Configuration lives under `bundle.fileAssociations` in `tauri.conf.json`, with fields `ext`, `mimeType`, `role` (`Editor`/`Viewer`/`Shell`/`QLGenerator`/`None`), `rank` (`Default`/`Owner`/`Alternate`/`None`), `name`, `exportedType` (for custom, non-standard extensions — reverse-DNS `identifier` + `conformsTo` parent types like `public.data`), and `androidIntentActionFilters`. Shows handling the resulting `RunEvent::Opened` event in Rust via managed `OpenedUrls` state plus an `opened_urls` command and an `"opened"` event emit, and consuming it from JS with `invoke('opened_urls')` for cold starts and `listen('opened', ...)` while the app is already running.

# learn/security/using-plugin-permissions — Using Plugin Permissions
File: [learn/security/using-plugin-permissions.md](learn/security/using-plugin-permissions.md)

First permissions lab: scaffolds an app with `create-tauri-app`, adds the `fs` plugin (`tauri add fs` or manual `cargo add tauri-plugin-fs` + `.plugin(tauri_plugin_fs::init())`), and walks through reading a plugin's `default.toml` to understand what its default permission set actually grants (e.g. `fs`'s default only covers the `$APP` folder). Then shows finding a specific autogenerated permission (`fs:allow-write-text-file`) and defining a custom scope restricted to one file (`$HOME/test.txt`) in `src-tauri/capabilities/default.json`, calling `writeTextFile` from `@tauri-apps/plugin-fs`, and diagnosing the classic `"fs.write_text_file not allowed"` runtime error that results from missing permissions. The practical, step-by-step companion to the conceptual Permissions/Scope/Capabilities security pages.

# learn/security/capabilities-for-windows-and-platforms — Capabilities for Different Windows and Platforms
File: [learn/security/capabilities-for-windows-and-platforms.md](learn/security/capabilities-for-windows-and-platforms.md)

Follow-on lab (assumes Using Plugin Permissions) demonstrating per-window and per-platform capability scoping in a multi-window app. Creates two windows (`first`, `second`) via `tauri.conf.json` or `WebviewWindowBuilder`, then splits capabilities into separate files by concern (`filesystem.json`, `dialog.json`) so `first` alone gets filesystem read access (`fs:allow-home-read` scoped via the capability's `windows` array) while both windows share a dialog capability (`dialog:allow-ask`). Also shows restricting a capability to specific operating systems with the `platforms` field (`linux`, `windows`, `macos`, `android`, `ios`). Open this when an app needs different windows or platforms to have different levels of backend access.

# learn/security/writing-plugin-permissions — Writing Plugin Permissions
File: [learn/security/writing-plugin-permissions.md](learn/security/writing-plugin-permissions.md)

Lab for plugin authors on defining permissions for a plugin's own commands. Scaffolds a plugin via `cargo tauri plugin new`, implements a new `write_custom_file` command in `src/commands.rs`, registers it in `build.rs`'s `COMMANDS` array so Tauri autogenerates `allow-`/`deny-` permissions for it under `permissions/autogenerated/commands`, exposes it through `invoke_handler` and a `guest-js` wrapper (noting invoke payload keys must be camelCase), adds it to the plugin's `permissions/default.toml` so it's enabled out of the box, and tests it from the plugin's bundled example Svelte app. Companion to Using Plugin Permissions, but from the plugin-development side rather than the app-consumer side.

# develop — Develop
File: [develop.md](develop.md)

Covers the day-to-day loop of running a Tauri app during development: `tauri dev` / `tauri android dev` / `tauri ios dev` (and per-package-manager variants), configuring `devUrl` and `beforeDevCommand` in `tauri.conf.json`, or pointing `frontendDist` at a static folder when no bundler is used. Explains opening the Web Inspector on desktop and mobile, physical iOS device setup with `TAURI_DEV_HOST` and `--force-ip-prompt`, mobile device/simulator selection, and using Xcode/Android Studio with the `--open` flag. Also documents file-watching behavior of `src-tauri` (`--no-watch`, `.taurignore` files), bridging Tauri APIs to a system browser via `tauri-invoke-http`, and source-control guidance (commit `Cargo.lock`, ignore `target/`). Start here for first-run setup and dev-server/mobile-connectivity troubleshooting.

# develop/configuration-files — Configuration Files
File: [develop/configuration-files.md](develop/configuration-files.md)

Explains the three main project config files and when to touch each: `tauri.conf.json`/`Tauri.toml` (app metadata, build hooks like `beforeDevCommand`/`beforeBuildCommand`, window/tray/plugin config), `Cargo.toml` (Rust dependencies, `tauri`/`tauri-build` version pinning, feature flags), and `package.json` (frontend scripts and `@tauri-apps/api`/`@tauri-apps/cli` deps). Covers supported config formats (JSON default, JSON5/TOML via `config-json5`/`config-toml` Cargo features), platform-specific override files (`tauri.linux.conf.json`, etc.) merged via JSON Merge Patch (RFC 7396, arrays replaced wholesale not merged), and extending config at build time with `tauri build --config <file>` for flavors like a beta build. Open this when deciding which file governs a given setting or debugging a version-mismatch/build-hook issue.

# develop/calling-rust — Calling Rust from the Frontend
File: [develop/calling-rust.md](develop/calling-rust.md)

The core reference for the command system: defining commands with `#[tauri::command]`, registering them via `tauri::generate_handler!`, invoking them from JS with `invoke()` (including the `window.__TAURI__.core.invoke` global and `withGlobalTauri`), passing camelCase or `rename_all = "snake_case"` arguments, returning `Result` for errors (with `thiserror` and custom `Serialize` examples for structured error kinds), and async commands including the `&str`/`State` borrowing limitation and workarounds. Also covers `tauri::ipc::Response` for large binary returns, `tauri::ipc::Channel` for streaming progress, accessing `WebviewWindow`/`AppHandle`/`State` in a command, reading the raw `tauri::ipc::Request` (headers, raw body), and the event system (`emit`, `emitTo`, `listen`, `once`, `unlisten`) with common pitfalls (unawaited unlisten, listener timing in React/Vue/Svelte, async event ordering). Read this whenever wiring a new frontend-to-Rust call.

# develop/calling-frontend — Calling the Frontend from Rust
File: [develop/calling-frontend.md](develop/calling-frontend.md)

Covers the inverse direction: Rust pushing data to the webview via the event system (`Emitter::emit`, `emit_to`, `emit_filter`, `EventTarget`, `Listener::listen`/`listen_any`/`unlisten`/`once`), Channels (`tauri::ipc::Channel`) for fast ordered streaming such as download progress with a tagged enum payload example, and direct JS execution via `WebviewWindow::eval` (with a pointer to the `serialize-to-javascript` crate for passing Rust data into eval'd scripts). Details global vs webview-scoped events, listener cleanup patterns per framework (React/Vue/Svelte), and explains why events (JSON-only, untyped, no capability gating) differ from commands and when to prefer Channels for high-throughput/ordered delivery. Use this when designing backend-initiated updates like progress bars or push-style notifications to the UI.

# develop/state-management — State Management
File: [develop/state-management.md](develop/state-management.md)

Explains managing shared app state via `Builder::manage()` / `App::manage()` and the `Manager` trait, retrieving it with `app.state::<T>()` or the `tauri::State` command extractor. Covers interior mutability with `std::sync::Mutex` (or Tokio's async `Mutex` when a `MutexGuard` must be held across an `.await`), why `Arc` is usually unnecessary since `State` already handles shared ownership, accessing state outside commands (e.g. in `on_window_event`) via `AppHandle`/`Manager::state()`, and the runtime-panic gotcha from mismatching the `State<'_, T>` type (e.g. forgetting the `Mutex` wrapper) — with a type-alias pattern to avoid it. Read this before adding any shared/mutable app data.

# develop/resources — Embedding Additional Files
File: [develop/resources.md](develop/resources.md)

Documents bundling extra non-frontend files ("resources") via `bundle.resources` in `tauri.conf.json`, either as a list (preserving original paths, with `_root_`/`_up_` substitution for absolute/`..` paths) or as a map for explicit source→target control, plus glob syntax nuances (`dir/`, `dir/*`, `dir/**/*` vs invalid `dir/**`). Covers resolving resource paths at runtime with Rust's `PathResolver::resolve` (`BaseDirectory::Resource`) and JS's `resolveResource`, reading resource files from Rust (`std::fs::read_to_string`) or JS (via the `fs` plugin with `readTextFile`), the Android-specific `asset://localhost/` APK asset scheme, and the ACL permission pattern needed (`fs:allow-resource-read-recursive`, `$RESOURCE/**/*` scope) to actually read them from the frontend. Use when shipping data files (translations, templates, binaries) alongside the app.

# develop/sidecar — Embedding External Binaries
File: [develop/sidecar.md](develop/sidecar.md)

Covers bundling and running external executables ("sidecars", e.g. a PyInstaller binary) via `bundle.externalBin` in `tauri.conf.json`, the required `-$TARGET_TRIPLE` filename suffix per platform (found via `rustc --print host-tuple`) and a Node.js renaming script example. Explains running sidecars from Rust with `tauri_plugin_shell::ShellExt` (`app.shell().sidecar(name).spawn()`, reading `CommandEvent::Stdout` and writing to `child` stdin) and from JS with `Command.sidecar()` / `command.execute()`, plus the required `shell:allow-execute`/`shell:allow-spawn` capability permissions and passing static/dynamic (regex-validated) arguments. Requires the shell plugin to be set up first. Read this when your app needs to shell out to a bundled non-Rust binary.

# develop/icons — App Icons
File: [develop/icons.md](develop/icons.md)

Explains generating platform icon sets from a single square PNG/SVG using the `tauri icon` CLI command (default input `./app-icon.png`, `-o`/`-p`/`--ios-color` flags), where generated icons land (`src-tauri/icons` for desktop, directly into the Xcode/Android Studio projects for mobile), and how to point `bundle.icon` at custom paths in `tauri.conf.json`. Also documents manual icon creation requirements per platform: `.icns` layer spec for macOS, `.ico` layer sizes (16/24/32/48/64/256) for Windows, PNG requirements (RGBA, 32bpp) for Linux, exact Android `mipmap-*dpi` launcher/foreground sizes, and the iOS `AppIcon-{size}x{size}@{scale}{extra}.png` naming convention with required sizes. Use when setting or regenerating app branding assets.

# develop/updating-dependencies — Updating Dependencies
File: [develop/updating-dependencies.md](develop/updating-dependencies.md)

Short guide on keeping Tauri dependencies current: updating npm packages (`@tauri-apps/cli`, `@tauri-apps/api`) per package manager and checking for outdated versions with `npm outdated`/`yarn outdated`, updating Cargo crates (`tauri`, `tauri-build`) in `src-tauri/Cargo.toml` plus `cargo update` or `cargo upgrade` via cargo-edit. Emphasizes the critical rule that the npm `@tauri-apps/api` package and the `tauri` crate must stay on the same minor version, and that plugin npm/crate pairs (e.g. `@tauri-apps/plugin-fs` and `tauri-plugin-fs`) must be kept at the exact same version since patch releases can introduce breaking IPC changes between them. Consult before or after bumping Tauri versions to avoid frontend/backend API mismatches.

# develop/debug — Debug
File: [develop/debug.md](develop/debug.md)

Entry point for debugging Tauri apps: detecting dev vs. production in Rust (`#[cfg(dev)]`, `cfg!(dev)`, `tauri::is_dev()`, `#[cfg(debug_assertions)]`), using the Rust console (`println!`, `RUST_BACKTRACE=1 tauri dev`), and opening the WebView inspector (right-click, `Ctrl+Shift+I`/`Cmd+Option+I`) including programmatic control via `WebviewWindow::open_devtools`/`close_devtools`. Explains creating debug builds with `tauri build --debug` and enabling the inspector in production builds via the `devtools` Cargo feature (noting it's a private macOS API, blocking App Store approval). Links out to IDE-specific guides for debugging the Rust Core process with GDB/LLDB. Read this first when triaging any bug before drilling into IDE-specific debug/* pages.

# develop/debug/vscode — Debug in VS Code
File: [develop/debug/vscode.md](develop/debug/vscode.md)

Step-by-step setup for debugging the Tauri Core (Rust) process in VS Code. Covers the cross-platform path using the `vscode-lldb` extension with a `.vscode/launch.json` `cargo` launch config (`--no-default-features` build, `--manifest-path=./src-tauri/Cargo.toml`) paired with `.vscode/tasks.json` background tasks that replicate `beforeDevCommand`/`beforeBuildCommand` since the Tauri CLI is bypassed. Also documents the Windows-only alternative using the C/C++ extension's `cppvsdbg` debugger pointed at the built `.exe`, with task grouping to build-then-launch. Use when setting up breakpoint debugging of Rust command handlers in VS Code.

# develop/debug/rustrover — Debug in JetBrains IDEs
File: [develop/debug/rustrover.md](develop/debug/rustrover.md)

Guide for debugging the Rust Core process in RustRover (also applies to IntelliJ/CLion). Covers attaching or creating a Cargo workspace pointing at `src-tauri/Cargo.toml`, setting up two Run/Debug configurations — a Cargo config for the Tauri app (with `--no-default-features` since the Tauri CLI's build-hook automation is bypassed) and a separate npm/Shell Script run config to manually start the dev server (replicating `beforeDevCommand`) — and launching both to get breakpoints working. Use this when the team's Rust IDE is RustRover/IntelliJ/CLion rather than VS Code.

# develop/debug/neovim — Debug in Neovim
File: [develop/debug/neovim.md](develop/debug/neovim.md)

Shows how to debug Tauri's Rust code in Neovim using `nvim-dap` plus `nvim-dap-ui`, requiring the `codelldb` binary and an `init.lua` config that defines a `codelldb` adapter and a "Launch file" configuration prompting for the target binary path. Also covers using the `overseer.nvim` plugin with a VS Code-style `.vscode/tasks.json` to run the dev server in the background (since the Tauri CLI isn't driving things), and example keybindings for stepping, breakpoints, and toggling the debugger UI. Use this for a Neovim-based Rust debugging workflow.

# develop/debug/crabnebula-devtools — CrabNebula DevTools
File: [develop/debug/crabnebula-devtools.md](develop/debug/crabnebula-devtools.md)

Describes CrabNebula's free DevTools app for inspecting a running Tauri app's embedded assets, config, logs, spans, command/event calls (with payloads and execution timing) via a web frontend. Setup: `cargo add tauri-plugin-devtools@2.0.0`, then call `tauri_plugin_devtools::init()` as early as possible in `main()` and register it with `builder.plugin(devtools)`, gated behind `#[cfg(debug_assertions)]` so it's development-only. Reach for this when you want a visual, real-time view of IPC traffic and logs instead of scattered `println!`/console output.

# develop/debug/linux-graphics — Linux Graphics Issues
File: [develop/debug/linux-graphics.md](develop/debug/linux-graphics.md)

Troubleshooting page for WebKitGTK rendering problems on Linux, mostly on NVIDIA GPUs: blank/white windows, flicker on resize, silent crashes on resize, and console errors `AcceleratedSurfaceDMABuf was unable to construct a complete framebuffer` or `Gdk-Message: Error 71 (Protocol error) dispatching to Wayland display`. Lists ordered workarounds (each trading off performance) — enable kernel mode setting (`nvidia_drm.modeset=1`), `__NV_DISABLE_EXPLICIT_SYNC=1`, `WEBKIT_DISABLE_DMABUF_RENDERER=1`, `WEBKIT_DISABLE_COMPOSITING_MODE=1` — settable via env vars or `std::env::set_var` in `main()` on `target_os = "linux"`. Also flags a subtler gotcha: WebGL/canvas content can silently fall back to a slow software path with no error, and WebKitGTK masks the real GPU renderer string (`WEBGL_debug_renderer_info` always reports "Apple GPU"), so apps with WebGL-heavy views should offer a non-WebGL fallback on Linux. Check this page for any Linux-only rendering/perf bug.

# develop/plugins — Plugin Development
File: [develop/plugins.md](develop/plugins.md)

The core guide for building a Tauri plugin: bootstrapping with `plugin new [name]` / `plugin android add` / `plugin ios add` (project layout: `desktop.rs`, `mobile.rs`, `commands.rs`, `permissions/`, `android/`, `ios/`, `guest-js/`), plugin naming conventions and identifier syntax rules (lowercase, hyphens, single colon), and declaring per-platform support level in `Cargo.toml`'s `[package.metadata.platforms.support]`. Covers lifecycle hooks (`setup`, `on_navigation`, `on_webview_ready`, `on_event`, `on_drop`), typed plugin config via `Builder::<R, Config>`, exposing a Rust API struct/extension trait, adding commands with `#[command]` and `invoke_handler`, and the full permissions system: permission TOML files, command scopes (`CommandScope`) vs global scopes (`GlobalScope`) with a `schemars`-generated JSON schema, permission sets, the `default` permission set, and autogenerated `allow-*`/`deny-*` permissions from a `COMMANDS` list in `build.rs`. Also links to state management for plugins. Read this before writing any custom Tauri plugin.

# develop/plugins/develop-mobile — Mobile Plugin Development
File: [develop/plugins/develop-mobile.md](develop/plugins/develop-mobile.md)

Extends the Plugin Development guide with Android (Kotlin, `app.tauri.plugin.Plugin` + `@TauriPlugin`/`@Command`) and iOS (Swift, `Plugin` class + `@objc` methods taking `Invoke`) native plugin implementation. Covers reading plugin config on mobile (`getConfig`/`parseConfig`), mobile-specific lifecycle hooks `load` and Android-only `onNewIntent`, defining mobile commands and calling them from Rust via `PluginHandle::run_mobile_plugin`, parsing command arguments with `@InvokeArg` (Android) or `Decodable` (iOS), calling back into Rust from mobile native code via JNI (Android, `Java_package_class_method` naming) and C FFI (iOS, `@_silgen_name`), the Android 16KB memory page rustflags workaround, runtime permission request/check flows (`checkPermissions`/`requestPermissions`, `PermissionState`), and emitting plugin events with `trigger()` consumed via `addPluginListener` (noting the required capability permission, e.g. `<plugin-name>:default`). Read this when a plugin needs native Kotlin/Swift code or must call Rust from that native code.

# develop/tests — Tests
File: [develop/tests.md](develop/tests.md)

Brief index page pointing to the two testing approaches: unit/integration testing against Tauri's mock runtime (no native webview, see `tests/mocking`) and end-to-end testing via the WebDriver protocol (see `tests/webdriver`), plus a mention of `tauri-action` for CI. Use only as a jumping-off point to the detailed mocking and WebDriver pages.

# develop/tests/mocking — Mock Tauri APIs
File: [develop/tests/mocking.md](develop/tests/mocking.md)

Documents the `@tauri-apps/api/mocks` module for frontend unit tests: `mockIPC(handler)` to intercept `invoke()` calls and simulate Rust command responses (with a Vitest example, `vi.spyOn(window.__TAURI_INTERNALS__, "invoke")` for call assertions, and a pattern for mocking sidecar/shell `execute`/`spawn` stdout/Terminated events), `mockWindows(current, ...others)` to fake window labels for multi-window code paths, and remembering to call `clearMocks()` between tests. Also covers the newer (2.7.0+) `shouldMockEvents` option to simulate `emit`/`listen` event-system traffic (noting `emitTo`/`emit_filter` aren't mocked yet), and notes that `mockIPC` is for unit-level mocking only — end-to-end mocking against a real running app uses `browser.tauri.mock()` via the WebDriver service instead. Use when writing frontend tests that need a fake Tauri environment without a real backend.

# develop/tests/webdriver — WebDriver
File: [develop/tests/webdriver.md](develop/tests/webdriver.md)

Overview of end-to-end testing via the WebDriver protocol, recommending WebdriverIO's `@wdio/tauri-service` (works on Windows, Linux, and macOS via an embedded WebDriver server, no external driver needed) scaffolded with `npm create wdio@latest` choosing "Desktop Testing" → "Tauri", configured with `appBinaryPath` and `driverProvider: 'embedded'`. Explains the two optional supporting plugins (`tauri-plugin-wdio-webdriver` for the embedded server, `tauri-plugin-wdio` for `browser.tauri.execute()`/IPC mocking/log capture), the alternative `tauri-driver`-backed or CrabNebula-fork driver providers, a renderer-only "browser mode" for fast frontend-only tests, and links onward to the CI guide and to driving `tauri-driver` directly (manual setup, Windows/Linux only) for non-Node or Selenium-based workflows. Start here to choose a WebDriver testing approach before diving into CI or manual-setup specifics.

# develop/tests/webdriver/manual-setup — Manual setup
File: [develop/tests/webdriver/manual-setup.md](develop/tests/webdriver/manual-setup.md)

Covers driving `tauri-driver` directly (`cargo install tauri-driver --locked`) without `@wdio/tauri-service`, for non-Node.js projects, Selenium users, or custom test harnesses — noting this path only supports Windows and Linux desktop (no macOS WKWebView driver) while iOS/Android work through Appium 2 in a non-streamlined way. Details platform prerequisites: `WebKitWebDriver`/`webkit2gtk-driver` on Linux, and matching Microsoft Edge Driver version to the installed Edge on Windows (via `msedgedriver-tool`, needing `msedgedriver.exe` on `$PATH` or `tauri-driver --native-driver`). Links to the Selenium and WebdriverIO example walkthroughs and the CI guide. Read this before hand-rolling a WebDriver test harness instead of using the managed service.

# develop/tests/webdriver/ci — Continuous Integration
File: [develop/tests/webdriver/ci.md](develop/tests/webdriver/ci.md)

Worked GitHub Actions example running WebDriver e2e tests (built on the manual `tauri-driver` WebdriverIO example) across `ubuntu-latest` and `windows-latest` in a matrix. Shows installing Linux Tauri build deps plus `webkit2gtk-driver` and `xvfb`, installing a matching `msedgedriver` on Windows via `msedgedriver-tool`, running `cargo test` before e2e tests, installing `tauri-driver` with `cargo install tauri-driver --locked`, and running the suite headless on Linux via `xvfb-run yarn test` versus directly on Windows. Use as a template when wiring WebDriver tests into CI.

# develop/tests/webdriver/example/selenium — Selenium
File: [develop/tests/webdriver/example/selenium.md](develop/tests/webdriver/example/selenium.md)

Walkthrough building a minimal Selenium-based e2e test suite against `tauri-driver` (assumes the manual-setup prerequisites are done) using Mocha, Chai, and `selenium-webdriver` in an `e2e-tests` directory. Shows the `test/test.js` structure: a `before()` hook that runs `tauri build --debug --no-bundle`, spawns `tauri-driver`, and builds a Selenium `Builder` with `capabilities.set('tauri:options', { application })` and `browserName: 'wry'` against `http://127.0.0.1:4444/`; an `after()` hook tearing everything down; and example `describe`/`it` assertions checking page text and computed background-color luminance. Use as a reference when wiring Selenium (rather than WebdriverIO) to `tauri-driver`.

# develop/tests/webdriver/example/webdriverio — WebdriverIO
File: [develop/tests/webdriver/example/webdriverio.md](develop/tests/webdriver/example/webdriverio.md)

Walkthrough hand-wiring WebdriverIO directly to `tauri-driver` (the manual, non-service way — notes most projects should prefer `@wdio/tauri-service` instead) in an `e2e-tests` directory. Covers the `wdio.conf.js` config: `capabilities` with `tauri:options.application` pointing at the debug binary, `onPrepare` running `tauri build --debug --no-bundle`, `beforeSession`/`afterSession` spawning and killing the `tauri-driver` process, and Mocha framework options; plus a sample spec file (`test/specs/example.e2e.js`) using WebdriverIO's `$()`/`getText()`/`getCSSProperty()` to assert page content and background-color luminance. Use as a template for wiring plain WebdriverIO (rather than the managed service or Selenium) to `tauri-driver`.

# distribute — Distribute
File: [distribute.md](distribute.md)

Overview page for shipping a Tauri app: building bundles with `tauri build` / `tauri bundle` (per package manager: npm, yarn, pnpm, deno, bun, cargo), splitting build and bundle steps with `--no-bundle` and `tauri bundle --bundles app,dmg`, and building an App Store variant via `tauri bundle --bundles app --config src-tauri/tauri.appstore.conf.json`. Explains app versioning via `tauri.conf.json > version` (falls back to `Cargo.toml > package > version`). Links out to signing docs (required on most platforms) and to every per-platform distribution page for Linux, macOS, Windows, Android, iOS, and cloud services. Start here to find which platform-specific guide to open next.

# distribute/appimage — AppImage
File: [distribute/appimage.md](distribute/appimage.md)

Covers distributing Linux apps as a self-contained AppImage that needs no install (`chmod a+x MyProject.AppImage` then run). Explains size tradeoffs (2-6MB apps balloon to 70+MB), the glibc/WebKitGTK 4.1 compatibility problem — build on the oldest base system you support (Ubuntu 22.04 or Debian 12 baseline) to avoid `GLIBC_2.33 not found` runtime errors — and recommends Docker or GitHub Actions for Linux builds. Documents `bundle.linux.appimage.bundleMediaFramework` for GStreamer-based audio/video support (Ubuntu-only, `ugly` plugin licensing caution) and `bundle.linux.appimage.files` for embedding custom files (destination paths must start with `/usr/`). Notes `linuxdeploy` can't cross-compile ARM AppImages — only native ARM devices/emulators or QEMU in CI work, and points to the GitHub Actions ARM runner guide.

# distribute/debian — Debian
File: [distribute/debian.md](distribute/debian.md)

Explains the stock `.deb` package the Tauri bundler produces, including auto-generated icons, desktop file, and dependencies (`libwebkit2gtk-4.1-0`, `libgtk-3-0`, plus `libappindicator3-1` when using the system tray). Repeats the glibc/WebKitGTK-4.1 base-system compatibility guidance (build on oldest supported base, e.g. Ubuntu 22.04/Debian 12) and system tray/PATH gotchas. Documents `bundle.linux.deb` for extra system dependencies and `bundle.linux.deb.files` for bundling custom files into the package. The bulk of the page is a detailed manual ARM cross-compilation walkthrough for Debian/Ubuntu hosts: installing Rust targets (`armv7-unknown-linux-gnueabihf`, `aarch64-unknown-linux-gnu`), linkers, `.cargo/config.toml` linker config, enabling foreign architectures with `dpkg --add-architecture`, editing `/etc/apt/sources.list`, installing `libwebkit2gtk-4.1-dev`/`libssl-dev` for the target arch, setting `PKG_CONFIG_SYSROOT_DIR`, and running `cargo tauri build --target <arch>`.

# distribute/rpm — RPM
File: [distribute/rpm.md](distribute/rpm.md)

Covers building, configuring, signing, and debugging RPM packages via `RpmConfig` in `tauri.conf.json`. Shows adding pre/post-install and pre/post-remove scripts (`preInstallScript`, `postInstallScript`, `preRemoveScript`, `postRemoveScript`), and setting `conflicts`, `provides`, `depends`, `files`, `obsoletes`, `desktopTemplate`, and `epoch`. Explains adding a license via `Cargo.toml > package.license` or `tauri.conf.json > bundle.license`/`licenseFile`. Building uses the standard `tauri build` (output in `src-tauri/target/release/bundle/rpm`). Signing uses a GPG key exported to `TAURI_SIGNING_RPM_KEY` (and optional `TAURI_SIGNING_RPM_KEY_PASSPHRASE`), with local verification steps using `gpg --export`, `rpm --import`, `~/.rpmmacros`, and `rpm --checksig`. Debugging section lists `rpm -qip`, `--queryformat`, `-qlp`, `--scripts`, `--requires`, `--whatrequires`, and `-ivvh`/`-Uvvh` for verbose install diagnostics. Ends with the same manual ARM cross-compilation steps as the Debian page.

# distribute/flatpak — Flathub
File: [distribute/flatpak.md](distribute/flatpak.md)

Walks through packaging a Tauri app as a Flatpak for distribution via Flathub, covering both open-source (build-from-source with `flatpak-node-generator` and `flatpak-cargo-generator.py` to generate `node-sources.json`/`cargo-sources.json`) and closed-source (repackaging a prebuilt `.deb` via `ar -x`/`tar` extraction) approaches. Shows a full AppStream metainfo XML template and a `flatpak-builder.yaml`/manifest example targeting `org.gnome.Platform`/`org.gnome.Sdk` runtime with `finish-args` for wayland/x11/dri/ipc sockets and tray icon permissions (`--talk-name=org.kde.StatusNotifierWatcher`, `--filesystem=xdg-run/tray-icon:create`), including an alternative using `temp_dir_path(app.path().app_cache_dir())` to avoid opening `$XDG_RUNTIME_DIR`. Documents installing `flatpak`/`flatpak-builder` per distro, building locally with `flatpak-builder --force-clean`, testing with `flatpak run`, and the full Flathub submission flow (fork repo, branch, PR against `new-pr`, review process).

# distribute/snapcraft — Snapcraft
File: [distribute/snapcraft.md](distribute/snapcraft.md)

Covers distributing on Snapcraft.io: installing `snapd`/`snapcraft` per distro (Debian, Arch, Fedora), installing the `core22` base snap, and registering an app name on snapcraft.io. Provides a full `snapcraft.yaml` example with `confinement: strict`, a `layout` bind-mount for `webkit2gtk-4.1`, `apps.<name>.extensions: [gnome]`, optional `single-instance` dbus slots/plugs for the single-instance plugin, `package-repositories`, and a `parts.build-app` section using `plugin: dump` with `build-packages`/`stage-packages` (webkit2gtk, appindicator, etc.) and an `override-build` script that runs `npm run tauri build -- --bundles deb` then extracts the deb with `dpkg -x`. Building uses `sudo snapcraft`; testing with `snap run`; manual releases via `snapcraft login` and `snapcraft upload --release=stable`; also covers connecting GitHub for automatic builds via the developer dashboard's Builds tab.

# distribute/aur — Publishing To The Arch User Repository
File: [distribute/aur.md](distribute/aur.md)

Guide to publishing a Tauri app to the AUR. Covers creating an AUR account with SSH keys, cloning the empty repo, and writing a `PKGBUILD` file — explains `pkgname`, `pkgver`, `pkgdesc`, `arch`, `url`, `install` (post-install/remove `.install` script), `depends` (lists the required Tauri runtime deps: cairo, gtk3, webkit2gtk-4.1, libsoup, etc.), and per-architecture `source_x86_64`/`source_aarch64`. Shows generating `.SRCINFO` via `makepkg --printsrcinfo`, testing with `makepkg`, and publishing via `git add`/`commit`/`push`. Includes two full worked examples: (1) extracting a package from a prebuilt `.deb` release asset with sha256sums and an `.install` script running `gtk-update-icon-cache`/`update-desktop-database`, and (2) building from source with a `-git` package using `pkgver()` derived from `git describe`, `makedepends` (cargo, pnpm, nodejs), and `pnpm tauri build -b deb` in the `build()` function.

# distribute/macos-application-bundle — macOS Application Bundle
File: [distribute/macos-application-bundle.md](distribute/macos-application-bundle.md)

Describes the `.app` bundle format (built via `tauri build --bundles app` on a Mac) and its internal file structure (`Contents/Info.plist`, `MacOS/<executable>`, `Resources/icon.icns`, `_CodeSignature`, `Frameworks`, `PlugIns`, `SharedSupport`). Covers extending `Info.plist` by creating `src-tauri/Info.plist` (merged with Tauri's generated values) and localizing it per-language via `InfoPlist.strings` files inside `<lang>.lproj` directories bundled through the `resources` feature. Documents entitlements via `src-tauri/Entitlements.plist` + `bundle.macOS.entitlements` (applied at signing time), `bundle.macOS.minimumSystemVersion` (default macOS 10.13), including custom macOS frameworks/dylibs via `bundle.macOS.frameworks`, and adding custom files into `<app>.app/Contents` via `bundle.macOS.files`. Open this for app bundle structure/config questions before diving into DMG or App Store specifics.

# distribute/dmg — DMG
File: [distribute/dmg.md](distribute/dmg.md)

Covers building an Apple Disk Image installer (`tauri build --bundles dmg`, macOS-only) that wraps the App Bundle in a drag-to-Applications installer window — the standard non-App-Store macOS distribution method. Documents customizing the installer window: background image via `bundle.macOS.dmg.background`, window size (default 660x400) via `dmg.windowSize`, initial position via `dmg.windowPosition`, and icon placement via `dmg.appPosition`/`dmg.applicationFolderPosition`. Notes a known CI/CD caution: icon sizes/positions aren't applied when building DMGs on CI platforms (tauri-apps/tauri#1731). Cross-references the App Bundle guide for general macOS config and the App Store guide for in-store distribution.

# distribute/app-store — App Store
File: [distribute/app-store.md](distribute/app-store.md)

Covers distributing both macOS and iOS apps to the Apple App Store, requiring an Apple Developer enrollment and code signing (links to sign/macos and sign/ios). Shows updating app icons with `tauri icon <path> --ios-color '#fff'` after `tauri ios init`. Explains registering the app in App Store Connect (Bundle ID must match `tauri.conf.json > identifier`) and setting `bundle.iOS.bundleVersion`/`bundle.macOS.bundleVersion` for custom `CFBundleVersion` schemes. macOS section details App-Store-specific setup: `bundle.category`, provisioning profile creation and embedding via `bundle.macOS.files.embedded.provisionprofile`, encryption export compliance (`ITSAppUsesNonExemptEncryption` in Info.plist), App Sandbox entitlements, building a universal binary with `--target universal-apple-darwin`, signing a `.pkg` with `xcrun productbuild --sign`, and uploading via `xcrun altool --upload-app --type macos`. iOS section covers `tauri ios build --export-method app-store-connect`, the generated `.ipa` path, and `altool --type ios` upload. Authentication section explains generating an App Store Connect API key (`APPLE_API_KEY_ID`, `APPLE_API_ISSUER`, `.p8` private key file placement).

# distribute/windows-installer — Windows Installer
File: [distribute/windows-installer.md](distribute/windows-installer.md)

Comprehensive reference for Windows installer output: `.msi` via WiX Toolset v3 (Windows-only, requires the VBSCRIPT optional feature) or `-setup.exe` via NSIS. Covers cross-compiling NSIS installers from Linux/macOS using `cargo-xwin`, LLVM/LLD, and the `x86_64-pc-windows-msvc` target; building for 32-bit (`i686-pc-windows-msvc`) and ARM64 (`aarch64-pc-windows-msvc`, needs VS "C++ ARM64 build tools"). Documents Windows 7 support (embedded WebView2 bootstrapper, `windows7-compat` Cargo feature for notifications), FIPS compliance via `TAURI_BUNDLER_WIX_FIPS_COMPLIANT`, and all five `webviewInstallMode` options (`downloadBootstrapper`, `embedBootstrapper`, `offlineInstaller`, `fixedVersion`, `skip`) with size/connectivity tradeoffs, plus `minimumWebview2Version`. WiX customization: custom `.wxs` template via `bundle.windows.wix.template`, WiX fragments (`fragmentPaths`, `componentRefs`), and i18n via `wix.language`/`localePath`. NSIS customization: custom `.nsi` template, installer hooks (`NSIS_HOOK_PREINSTALL/POSTINSTALL/PREUNINSTALL/POSTUNINSTALL`) with a worked example installing a bundled VC++ Redistributable via `msiexec /passive`, `installMode` (`perMachine`/`both`), and `nsis.languages`/`displayLanguageSelector`.

# distribute/microsoft-store — Microsoft Store
File: [distribute/microsoft-store.md](distribute/microsoft-store.md)

Covers submitting a Windows app (as unpacked EXE/MSI, since Tauri doesn't produce MSIX) to the Microsoft Store. Requires a Microsoft developer account and registering the app in Partner Center ("EXE or MSI app"). Icons via `tauri icon <path>`. The linked installer must use the Offline Installer WebView2 mode (`bundle.windows.webviewInstallMode.type: "offlineInstaller"`), typically isolated into a `tauri.microsoftstore.conf.json` merged in with `tauri build --no-bundle` + `tauri bundle --config ...`. Covers the Store's silent-install requirement: NSIS installers use `/S` (uppercase), MSI uses `/quiet` — must be entered in Partner Center's silent install parameters or submission is rejected. Notes the `publisher` config value cannot match `productName` (derived from the bundle identifier's second segment otherwise) and must be set explicitly via `bundle.publisher` to avoid submission conflicts.

# distribute/google-play — Google Play
File: [distribute/google-play.md](distribute/google-play.md)

Covers publishing the Android app to Google Play, built on an Android Studio project (official Android publishing practices apply). Requires a Play Console developer account and Android code signing (links to sign/android). Icons via `tauri icon <path>` after `tauri android init`. Building: `tauri android build --aab` for the recommended Android App Bundle, or `--apk` for APKs (testing/off-store distribution). Documents the derived `versionCode` formula (`major*1000000 + minor*1000 + patch`) and overriding it via `bundle.android.versionCode`. Covers `--target aarch64 --target armv7` to limit architectures, `--split-per-abi` for per-arch bundles (off-store use only, Play handles arch selection itself), and raising the minimum Android version (default Android 7.0/SDK 24) via `bundle.android.minSdkVersion`. Output AAB path: `gen/android/app/build/outputs/bundle/universalRelease/app-universal-release.aab`. Notes the first upload must be done manually via the Play Console website to verify signature/bundle ID; full release automation via the Google Play Developer API is still a work in progress.

# distribute/crabnebula-cloud — Distributing with CrabNebula Cloud
File: [distribute/crabnebula-cloud.md](distribute/crabnebula-cloud.md)

Short overview of CrabNebula Cloud, an official Tauri-partner CDN/distribution platform that integrates with Tauri's updater, supports multiple release channels, download buttons, and download metrics. Setup: sign in at web.crabnebula.cloud with GitHub, create an organization and application, install the CrabNebula CLI to create releases and upload bundles; a GitHub Action is available for CI. Points to the fuller `distribute/pipelines/crabnebula-cloud` page and the external CrabNebula Cloud docs for details. Open this when deciding whether to add a hosted update/distribution CDN instead of (or alongside) GitHub Releases.

# distribute/sign/linux — Linux Code Signing
File: [distribute/sign/linux.md](distribute/sign/linux.md)

Covers optional AppImage signing with gpg/gpg2 (not required to run on Linux, but increases trust). Generate a key with `gpg2 --full-gen-key`. Signing env vars: `SIGN=1` to enable, `SIGN_KEY` to pick a specific key ID, `APPIMAGETOOL_SIGN_PASSPHRASE` for the key password (required in CI), `APPIMAGETOOL_FORCE_SIGN=1` to fail the build on signing errors. Shows displaying the embedded signature with `--appimage-signature`. Important caveat: AppImage itself does not validate the signature at runtime — users must manually verify with the separate `validate-$PLATFORM.AppImage` tool, and you must publish your key fingerprint on an authenticated channel (e.g. HTTPS site) for that verification to mean anything.

# distribute/sign/macos — macOS Code Signing
File: [distribute/sign/macos.md](distribute/sign/macos.md)

Central reference for macOS code signing, required for App Store listing and to avoid the "app is broken" Gatekeeper warning. Requires an Apple Developer account (paid, or free for testing only — no notarization) and a Mac for signing. Covers creating a CSR and certificate (`Apple Distribution` for App Store, `Developer ID Application` for outside-store) via the Certificates page, downloading/installing the `.cer`, and finding the signing identity with `security find-identity -v -p codesigning` to set `bundle.macOS.signingIdentity` or the `APPLE_SIGNING_IDENTITY` env var. CI/CD section covers exporting the certificate to `.p12`, base64-encoding it (`openssl base64`), and setting `APPLE_CERTIFICATE`/`APPLE_CERTIFICATE_PASSWORD`, with a full example GitHub Actions job using `security create-keychain`/`import`/`set-key-partition-list` and `tauri-apps/tauri-action@v0`. Notarization section covers both App Store Connect API key auth (`APPLE_API_ISSUER`, `APPLE_API_KEY`, `APPLE_API_KEY_PATH`) and Apple ID auth (`APPLE_ID`, `APPLE_PASSWORD` app-specific password, `APPLE_TEAM_ID`), plus `--skip-stapling` for iterative notarization passes. Ad-Hoc Signing section covers the `-` pseudo-identity for `signingIdentity` when no Apple-authenticated identity is available (useful for Apple Silicon where signing is mandatory), noting it does not remove the Privacy & Security "unknown developer" prompt.

# distribute/sign/windows — Windows Code Signing
File: [distribute/sign/windows.md](distribute/sign/windows.md)

Covers Windows code signing (required for Microsoft Store listing and to avoid SmartScreen warnings), across three approaches. OV Certificates section (only for certs acquired before June 1 2023 — EV/newer-OV certs no longer get special SmartScreen treatment since 2024) walks through converting `.cer`+key to `.pfx` with `openssl pkcs12`, importing via PowerShell `Import-PfxCertificate`, extracting `certificateThumbprint`/`digestAlgorithm`/`timestampUrl` from `certmgr.msc`, and setting `bundle.windows.certificateThumbprint`/`digestAlgorithm`/`timestampUrl` in `tauri.conf.json`; includes a full GitHub Actions example with `WINDOWS_CERTIFICATE`/`WINDOWS_CERTIFICATE_PASSWORD` secrets and `certutil -decode`. Azure Key Vault section uses the `relic` signing tool with a `relic.conf` referencing `AZURE_CLIENT_ID`/`AZURE_TENANT_ID`/`AZURE_CLIENT_SECRET`, wired in via `bundle.windows.signCommand`. Custom Sign Command section explains `bundle.windows.signCommand` as the general escape hatch for any codesign tool, required when cross-compiling from Linux/macOS. Azure Artifact Signing (formerly Azure Trusted Signing) section covers the `artifact-signing-cli` tool and its `-e`/`-a`/`-c`/`-d` flags wired into `signCommand`.

# distribute/sign/android — Android Code Signing
File: [distribute/sign/android.md](distribute/sign/android.md)

Covers signing Android App Bundles/APKs for Play Store upload, required before distribution. Generating a keystore with `keytool -genkey -v -keystore ~/upload-keystore.jks -keyalg RSA -keysize 2048 -validity 10000 -alias upload` (notes `keytool` may need to be found inside the Android Studio JBR bin on each OS). Configuring the signing key via `src-tauri/gen/android/keystore.properties` (`password`, `keyAlias`, `storeFile`) — warns to keep both the keystore and this file out of source control — with a GitHub Actions snippet decoding a base64 `ANDROID_KEY_BASE64` secret. Gradle wiring section shows editing `src-tauri/gen/android/app/build.gradle.kts` to add a `signingConfigs.release` block reading `keystore.properties` via `FileInputStream`/`Properties()` and assigning it in `buildTypes.release.signingConfig`. Also mentions Google Play App Signing as an additional Google-side signing mechanism.

# distribute/sign/ios — iOS Code Signing
File: [distribute/sign/ios.md](distribute/sign/ios.md)

Covers iOS code signing, required for App Store and most on-device installs. Requires an Apple Developer enrollment ($99/yr) and a Mac. Automatic Signing (default, most convenient) lets Xcode manage provisioning locally via the account added in Xcode Settings > Accounts; for CI, requires an App Store Connect API key set via `APPLE_API_ISSUER`, `APPLE_API_KEY`, `APPLE_API_KEY_PATH` (Admin access). Manual Signing section covers exporting the certificate as base64 (`base64 -i cert.p12 | pbcopy`) for `IOS_CERTIFICATE`/`IOS_CERTIFICATE_PASSWORD`, and the mobile provisioning profile as base64 for `IOS_MOBILE_PROVISION`. Includes a table of which certificate type to use per export method: Apple Development for `debugging`, Apple/iOS Distribution for `app-store-connect` and `ad-hoc`. Provisioning profile creation requires matching Bundle ID to `tauri.conf.json > identifier` and must be an "App Store Connect" profile type.

# distribute/pipelines/crabnebula-cloud — CrabNebula Cloud
File: [distribute/pipelines/crabnebula-cloud.md](distribute/pipelines/crabnebula-cloud.md)

Duplicate of the top-level `distribute/crabnebula-cloud` content presented under the Pipelines section: CrabNebula Cloud is a CDN/distribution platform integrated with Tauri's updater, offering release channels, download buttons, and metrics. Setup is signing in at web.crabnebula.cloud with GitHub, creating an org/app, and using the CrabNebula CLI (or its GitHub Action) to upload release bundles. Points to docs.crabnebula.dev/cloud for full details. Open this specifically when looking at it from the CI/CD pipelines index rather than the platform distribution index.

# distribute/pipelines/github — GitHub
File: [distribute/pipelines/github.md](distribute/pipelines/github.md)

Guide to automating builds and releases with `tauri-apps/tauri-action` in GitHub Actions, including wiring the updater to query GitHub releases. Notes to configure Windows/macOS code signing separately (links sign/windows, sign/macos) and to use an ad-hoc macOS signing identity if no Apple certificate is available, to avoid Apple Silicon builds being flagged as "damaged". Explains trigger options (push to `release` branch by default, or a version tag like `app-v*`) and the `projectPath` input for non-root apps. Provides a full example workflow matrix building Windows x64, Linux x64/ARM64, and macOS x64/ARM64 using `actions/checkout@v7`, `actions/setup-node@v6`, `dtolnay/rust-toolchain@stable`, `swatinem/rust-cache@v2`, and `tauri-apps/tauri-action@v1` (with `tagName`, `releaseName`, `releaseDraft`, `args` inputs) — installing `libwebkit2gtk-4.1-dev libappindicator3-dev librsvg2-dev patchelf xdg-utils` on Ubuntu runners. Arm Runner Compilation section covers `pguyot/arm-runner-action` for emulated ARM builds on `ubuntu-22.04` (slow, ~1hr for a fresh project, cost caution for private repos) as an alternative now mostly superseded by GitHub's native `ubuntu-22.04-arm`/`ubuntu-24.04-arm` runners for public repos. Troubleshooting section covers the "Resource not accessible by integration" error, fixed by enabling "Read and write permissions" for `GITHUB_TOKEN` in repo Settings > Actions > Workflow permissions.

# plugin — Features & Recipes
File: [plugin.md](plugin.md)

Index page for Tauri's official plugin ecosystem: lists every official plugin (Autostart, Barcode Scanner, Biometric, Clipboard, CLI, Deep Linking, Dialog, File System, Geolocation, Global Shortcut, Haptics, HTTP Client, Localhost, Logging, NFC, Notifications, Opener, OS Information, Persisted Scope, Positioner, Process, Shell, Single Instance, SQL, Store, Stronghold, Updater, Upload, Websocket, Window State) with a one-line description and link, plus community plugins and community integrations built by the ecosystem (analytics, Bluetooth, Sentry, RPC wrappers, and more). Includes a support table mapping each official plugin to the Windows/Linux/macOS/Android/iOS platforms it supports and its minimum Rust version (1.77.2). Use this page to find which specific plugin page to open next rather than for API details.

# plugin/autostart — Autostart
File: [plugin/autostart.md](plugin/autostart.md)

Automatically launches the app at system startup, desktop only (Windows, Linux, macOS via `MacosLauncher::LaunchAgent`); crate `tauri-plugin-autostart` targets `cfg(any(target_os = "macos", windows, target_os = "linux"))`. Install with npm package `@tauri-apps/plugin-autostart`. JS API: `enable()`, `isEnabled()`, `disable()`. Rust: `AutostartExt`/`ManagerExt`, `tauri_plugin_autostart::init(MacosLauncher::LaunchAgent, Some(vec!["--flag1"]))`, then `app.autolaunch()` for enable/disable/is_enabled. The default permission set (`autostart:default`) grants `allow-enable`, `allow-disable`, and `allow-is-enabled`, so most apps need no extra capability configuration beyond enabling the default set.

# plugin/barcode-scanner — Barcode Scanner
File: [plugin/barcode-scanner.md](plugin/barcode-scanner.md)

Lets a mobile app use the camera to scan QR codes, EAN-13, and other barcode formats; Android and iOS only. Install crate `tauri-plugin-barcode-scanner` (target `cfg(any(target_os = "android", target_os = "ios"))`) and npm `@tauri-apps/plugin-barcode-scanner`. iOS requires `NSCameraUsageDescription` in `src-tauri/Info.ios.plist`. JS API: `scan({ windowed: true, formats: [Format.QRCode] })` — `windowed: true` makes the webview transparent instead of opening a separate camera view. Permissions are all denied by default; the default permission set covers `allow-scan`, `allow-cancel`, `allow-check-permissions`, `allow-request-permissions`, `allow-open-app-settings`, and `allow-vibrate`, typically declared in a mobile-only capability file.

# plugin/biometric — Biometric
File: [plugin/biometric.md](plugin/biometric.md)

Prompts the user for biometric authentication (Face ID, Touch ID, fingerprint) on Android and iOS only. Install crate `tauri-plugin-biometric` and npm `@tauri-apps/plugin-biometric`. iOS requires `NSFaceIDUsageDescription` in `src-tauri/Info.ios.plist`. JS API: `checkStatus()` to detect availability, `authenticate(reason, options)` with options like `allowDeviceCredential`, `cancelTitle`, `fallbackTitle` (iOS only), and `title`/`subtitle`/`confirmationRequired` (Android only). Rust: `BiometricExt`, `app_handle.biometric().status()` / `.authenticate(reason, AuthOptions)`. The default permission set `biometric:default` grants `allow-authenticate` and `allow-status`.

# plugin/cli — Command Line Interface (CLI)
File: [plugin/cli.md](plugin/cli.md)

Parses command-line arguments using `clap`, driven by a CLI schema (`args`, `subcommands` with positional/named/flag arguments) declared under `tauri.conf.json > plugins > cli`; desktop only (Windows/Linux/macOS). Install crate `tauri-plugin-cli` and npm `@tauri-apps/plugin-cli`. On Windows, production builds cannot write output back to the calling console by default (see tauri#8305). JS API: `getMatches()` returns `{ args, subcommand }`. Rust: `CliExt`, `app.cli().matches()`. Only default permission set exists, `cli:default`, which grants `allow-cli-matches`.

# plugin/clipboard — Clipboard
File: [plugin/clipboard.md](plugin/clipboard.md)

Reads and writes the system clipboard on all platforms; Android and iOS support plain text only. Crate is `tauri-plugin-clipboard-manager` (note the folder/page is named "clipboard" but the crate/capability identifier is `clipboard-manager`), npm package `@tauri-apps/plugin-clipboard-manager`. JS API: `writeText()`, `readText()`, plus `readImage`, `writeHtml`, `writeImage`, `clear` commands. Rust: `ClipboardExt`, `app.clipboard().write_text()` / `.read_text()`. No features are enabled by default — clipboard access is considered inherently dangerous, so every command (`clipboard-manager:allow-read-text`, `allow-write-text`, `allow-read-image`, `allow-write-image`, `allow-write-html`, `allow-clear`) must be explicitly added to a capability.

# plugin/deep-linking — Deep Linking
File: [plugin/deep-linking.md](plugin/deep-linking.md)

Registers the app as the default handler for a URL scheme or verified host, on desktop (Windows/Linux/macOS) and mobile (Android/iOS); deep links must be statically declared in config, no dynamic runtime registration on mobile. Crate `tauri-plugin-deep-link`, npm `@tauri-apps/plugin-deep-link`. Config under `tauri.conf.json > plugins > deep-link` (mobile `scheme`/`host`/`pathPrefix`/`appLink`, desktop `schemes`). Verified links need Android's `.well-known/assetlinks.json` or iOS's `.well-known/apple-app-site-association`. JS: `getCurrent()`, `onOpenUrl(callback)`. Rust: `DeepLinkExt::get_current()`, `on_open_url()`, and `register()`/`register_all()` for runtime scheme registration on Linux/Windows (useful for dev/AppImage). Pairs with the single-instance plugin (`features = ["deep-link"]`, registered first) to route links to one instance. Default permission grants only `allow-get-current`; capabilities typically also need `core:event:default`.

# plugin/dialog — Dialog
File: [plugin/dialog.md](plugin/dialog.md)

Shows native OS dialogs: Yes/No (`ask`), Ok/Cancel (`confirm`), message dialogs, and open/save file/directory pickers. All platforms; Android and iOS lack a folder picker. Crate `tauri-plugin-dialog`, npm `@tauri-apps/plugin-dialog`. JS: `ask()`, `confirm()`, `message()`, `open({ multiple, directory })`, `save({ filters })`. Rust: `DialogExt`, `app.dialog().message()...blocking_show()`, `.file().blocking_pick_file()`, `.file().add_filter(...).blocking_save_file()` (plus non-blocking `show()`/`pick_file()` variants). File dialogs return filesystem paths on desktop, `file://` URIs on iOS, and content URIs on Android — pair with the fs plugin to handle all formats. Default permission set grants `allow-message`, `allow-save`, `allow-open` (`allow-ask`/`allow-confirm` are deprecated aliases for `message`).

# plugin/file-system — File System
File: [plugin/file-system.md](plugin/file-system.md)

Core disk-access plugin (`fs`) for the frontend — crate `tauri-plugin-fs`, npm `@tauri-apps/plugin-fs` — all platforms, with gotchas: installed Windows apps may need admin rights to write `$RESOURCES`, Linux/macOS deny `$RESOURCES` writes outright, and Android/iOS restrict access to the app folder by default. JS API covers create/open/read/write (separate text vs binary calls, plus streaming `readTextFileLines`), `mkdir`/`readDir`, `copyFile`/`rename`/`remove`/`truncate`, `exists`/`stat`/`lstat`, and `watch`/`watchImmediate` (needs the `watch` Cargo feature). On Rust only scope APIs are exposed — use `std::fs`/`tokio::fs` for real I/O. Paths resolve via `BaseDirectory` variants or the path API, and `../` traversal is blocked. Every command needs a permission plus a matching path scope (e.g. `{"identifier":"fs:allow-exists","allow":[{"path":"$APPDATA/*"}]}`); `fs:default` only grants read+mkdir on app-specific dirs (AppConfig/AppData/AppLocalData/AppCache/AppLog) and denies webview data folders. Android needs `READ_EXTERNAL_STORAGE`/`WRITE_EXTERNAL_STORAGE` for media dirs; iOS needs a `PrivacyInfo.xcprivacy` file declaring `NSPrivacyAccessedAPICategoryFileTimestamp`. Scope path variables include `$APPDATA`, `$HOME`, `$DOWNLOAD`, `$RESOURCE`, `$TEMP`, and many more.

# plugin/geolocation — Geolocation
File: [plugin/geolocation.md](plugin/geolocation.md)

Gets and watches the device's current position (latitude/longitude plus altitude, heading, and speed where available); all five platforms. Crate `tauri-plugin-geolocation` (mobile-targeted for the Rust dependency), npm `@tauri-apps/plugin-geolocation`. iOS needs `NSLocationWhenInUseUsageDescription` in `Info.ios.plist`; Android auto-adds `ACCESS_COARSE_LOCATION`/`ACCESS_FINE_LOCATION` to `AndroidManifest.xml`, and apps requiring GPS should add `<uses-feature android:name="android.hardware.location.gps" android:required="true"/>`. JS API: `checkPermissions()`, `requestPermissions(['location'])`, `getCurrentPosition()`, `watchPosition(options, callback)`. No default permission set exists — capabilities must explicitly list `geolocation:allow-check-permissions`, `allow-request-permissions`, `allow-get-current-position`, `allow-watch-position` (and typically `core:default`).

# plugin/global-shortcut — Global Shortcut
File: [plugin/global-shortcut.md](plugin/global-shortcut.md)

Registers OS-wide (global) keyboard shortcuts that fire even when the app isn't focused; desktop only. Crate `tauri-plugin-global-shortcut` (target `cfg(any(target_os = "macos", windows, target_os = "linux"))`), npm `@tauri-apps/plugin-global-shortcut`. JS: `register('CommandOrControl+Shift+C', callback)`. Rust: `GlobalShortcutExt`, `Shortcut::new(Some(Modifiers::CONTROL), Code::KeyN)`, `Builder::new().with_handler(...)`, `app.global_shortcut().register(shortcut)`, matching on `ShortcutState::Pressed`/`Released`. No features are enabled by default since shortcuts are considered potentially dangerous; capabilities must explicitly list `allow-register`, `allow-unregister`, `allow-is-registered`, `allow-register-all`, `allow-unregister-all`.

# plugin/haptics — Haptics
File: [plugin/haptics.md](plugin/haptics.md)

Triggers haptic feedback and vibrations; Android and iOS only, and there's no vibration-support standard on Android so results vary by device. Crate `tauri-plugin-haptics` (target `cfg(any(target_os = "android", target_os = "ios"))`), npm `@tauri-apps/plugin-haptics`. JS API: `vibrate(duration)`, `impactFeedback(style)`, `notificationFeedback(type)`, `selectionFeedback()`. No default permission set — a mobile capability must explicitly list `haptics:allow-vibrate`, `allow-impact-feedback`, `allow-notification-feedback`, `allow-selection-feedback`.

# plugin/http-client — HTTP Client
File: [plugin/http-client.md](plugin/http-client.md)

Makes HTTP requests from JS (via a `fetch`-compatible API) or Rust (re-exporting `reqwest` directly); all platforms. Crate `tauri-plugin-http`, npm `@tauri-apps/plugin-http`. JS: `fetch(url, { method })`, closely matching the Fetch Web API; forbidden request headers are stripped unless the `unsafe-headers` Cargo feature is enabled. Rust: `use tauri_plugin_http::reqwest; reqwest::get(url).await`. Every request needs an explicit URL allow/deny scope on the `http:default` permission (e.g. `{"identifier":"http:default","allow":[{"url":"https://*.tauri.app"}]}`) — the default permission enables all fetch commands (`allow-fetch`, `allow-fetch-send`, `allow-fetch-read-body`, `allow-fetch-cancel`, `allow-fetch-cancel-body`) but authorizes no origins until scoped.

# plugin/localhost — Localhost
File: [plugin/localhost.md](plugin/localhost.md)

Serves the app's bundled assets over a localhost HTTP server instead of Tauri's default custom protocol; all platforms. The docs explicitly warn this brings considerable security risk and should only be used if you know what you're doing — prefer the default custom protocol otherwise. Crate is `tauri-plugin-localhost`; there is no npm/JS package since this is a Rust-only plugin with no frontend API. Setup: `tauri_plugin_localhost::Builder::new(port).build()`, then in `setup()` create a `WebviewWindowBuilder` pointed at `WebviewUrl::External("http://localhost:{port}")`. No capabilities/permissions section exists since there is no JS surface.

# plugin/logging — Logging
File: [plugin/logging.md](plugin/logging.md)

Configurable structured logging for the app; all platforms. Crate `tauri-plugin-log`, npm `@tauri-apps/plugin-log`. JS: `warn`/`debug`/`trace`/`info`/`error`, `attachConsole()` to mirror Rust logs into the webview devtools console, `attachLogger()`. Rust: use the `log` crate's macros (`log::info!`, etc.) directly. Builder supports multiple `Target`s — `Stdout` (default), `Stderr`, `Webview`, `LogDir { file_name }` (OS-specific log dirs, e.g. `~/Library/Logs/<bundleId>` on macOS), and `Folder { path, file_name }` — plus `max_file_size`/`rotation_strategy(KeepAll)`, `level()`/`level_for(module, level)` filtering, a custom `filter()` predicate, custom `format()` per target, and `timezone_strategy` (UTC by default). Default permission set `log:default` grants only `allow-log`.

# plugin/nfc — NFC
File: [plugin/nfc.md](plugin/nfc.md)

Reads and writes NFC tags (generic or NDEF-formatted); Android and iOS only. Crate `tauri-plugin-nfc` (target `cfg(any(target_os = "android", target_os = "ios"))`), npm `@tauri-apps/plugin-nfc`. iOS requires deployment target 14+ (set `IPHONEOS_DEPLOYMENT_TARGET` to 14.0 in the Xcode project), `NFCReaderUsageDescription` in `Info.ios.plist`, and the "Near Field Communication Tag Reading" capability/entitlement. JS: `isAvailable()`, `scan({ type: 'ndef' | 'tag' }, options)` with optional mime-type/URI/tech-list filters (filters Android-only), `write(payload, options)` using `textRecord()`/`uriRecord()` helpers. Rust: `NfcExt`, `app.nfc().is_available()/.scan()/.write()`. Default permission `nfc:default` grants `allow-is-available` and `allow-scan`; `allow-write` must be added explicitly.

# plugin/notification — Notifications
File: [plugin/notification.md](plugin/notification.md)

Sends native OS notifications; all platforms, though Windows notifications only work for installed apps (dev mode shows the PowerShell name/icon). Crate `tauri-plugin-notification`, npm `@tauri-apps/plugin-notification`. JS flow: `isPermissionGranted()` → `requestPermission()` → `sendNotification({ title, body, channelId, attachments })`. Mobile-only extras: `registerActionTypes()` + `onAction()` for interactive buttons/text-input actions; `createChannel()`/`channels()`/`removeChannel()` for Android-style channels (`importance`, `visibility`, `lights`, `vibration`, `sound`) usable cross-platform. Rust: `NotificationExt`, `app.notification().builder().title().body().show()`. Default permission set grants nearly everything (`allow-notify`, `allow-is-permission-granted`, `allow-request-permission`, action/channel/batch commands, `allow-cancel`, `allow-get-active`/`get-pending`).

# plugin/opener — Opener
File: [plugin/opener.md](plugin/opener.md)

Opens files and URLs in the default (or a specified) application, and reveals files in the system file explorer; all platforms, though Android/iOS only support opening URLs via `open`. Crate `tauri-plugin-opener`, npm `@tauri-apps/plugin-opener`. JS: `openPath(path, with?)`, `openUrl(url, with?)`. Rust: `OpenerExt`, `app.opener().open_path()/.open_url()`. Scopes use glob patterns for both `path` (`opener:allow-open-path`) and `url` (`opener:allow-open-url`) permissions. The default permission set allows opening `mailto:`, `tel:`, `https://`, and `http://` links plus `reveal-item-in-dir`; opening other custom paths/schemes needs explicit scoped capability entries. Replaces the old `shell.open` API.

# plugin/os-info — OS Information
File: [plugin/os-info.md](plugin/os-info.md)

Reads operating-system information — platform, version, architecture, family, locale, os-type, executable extension, hostname; all platforms. Crate `tauri-plugin-os`, npm `@tauri-apps/plugin-os`. JS/Rust: `platform()` returns a compile-time constant, one of `linux`, `macos`, `ios`, `freebsd`, `dragonfly`, `netbsd`, `openbsd`, `solaris`, `android`, `windows`. Default permission set grants everything except hostname — `allow-arch`, `allow-exe-extension`, `allow-family`, `allow-locale`, `allow-os-type`, `allow-platform`, `allow-version`; `allow-hostname` is deliberately excluded and must be added explicitly for privacy reasons.

# plugin/persisted-scope — Persisted Scope
File: [plugin/persisted-scope.md](plugin/persisted-scope.md)

Saves filesystem and asset runtime-scope changes to disk and restores them automatically on the next app launch; all platforms. Crate `tauri-plugin-persisted-scope`; there is no JS API or npm package. Critical setup order: it must be registered *after* the `fs` plugin in `lib.rs` (`tauri_plugin_fs::init()` before `tauri_plugin_persisted_scope::init()`) — registering it first silently breaks persistence and prints a dev-mode warning. No capability/permission configuration is required since the plugin exposes no commands; it operates transparently once set up correctly.

# plugin/positioner — Positioner
File: [plugin/positioner.md](plugin/positioner.md)

Moves windows to well-known screen positions (a Tauri port of `electron-positioner`); desktop only. Crate `tauri-plugin-positioner` (target `cfg(any(target_os = "macos", windows, target_os = "linux"))`), npm `@tauri-apps/plugin-positioner`. JS: `moveWindow(Position.TopRight)`. Rust: `WindowExt`, `win.move_window(Position::TopRight)`. Tray-relative positioning needs the `tray-icon` Cargo feature and wiring `on_tray_icon_event` to call `tauri_plugin_positioner::on_tray_event`. If moving windows only from Rust, the JS package/plugin registration can be skipped and only the Cargo dependency kept. Default permission `positioner:default` grants `allow-move-window`, `allow-move-window-constrained`, `allow-set-tray-icon-state`.

# plugin/process — Process
File: [plugin/process.md](plugin/process.md)

Accesses the current process: exit with a status code or relaunch the app; all platforms. Crate `tauri-plugin-process`, npm `@tauri-apps/plugin-process`. Companion to the shell plugin, which spawns *child* processes (this plugin only manages the current one). JS: `exit(code)`, `relaunch()`. Rust: `app.exit(code)`, `app.restart()` (methods on `AppHandle`). Default permission set `process:default` grants `allow-exit` and `allow-restart`.

# plugin/shell — Shell
File: [plugin/shell.md](plugin/shell.md)

Spawns child processes and runs shell commands; all platforms, though Android/iOS only support opening URLs via `open` (see the Opener plugin, which now owns that use case). Crate `tauri-plugin-shell`, npm `@tauri-apps/plugin-shell`. JS: `Command.create('exec-sh', ['-c', "echo 'Hello'"]).execute()`. Rust: `ShellExt`, `app_handle.shell().command("echo").args([...]).output().await`. Arbitrary command execution is not allowed by default — `shell:allow-execute` needs a scoped allow list naming the exact command `name`, `cmd`, and `args` (with validators, e.g. regex `\S+`), and whether it's a `sidecar`. The default permission set only grants `allow-open` with a preconfigured scope for `http(s)://`, `tel:`, and `mailto:` links; `execute`/`spawn`/`kill`/`stdin-write` all require explicit scoped permissions.

# plugin/single-instance — Single Instance
File: [plugin/single-instance.md](plugin/single-instance.md)

Ensures only one instance of the app runs at a time; desktop only (Windows/Linux/macOS), no JS API or npm package. Crate `tauri-plugin-single-instance`, and it must be the very first plugin registered in `lib.rs` to work correctly. `init(|app, args, cwd| {...})` runs when a second launch attempt is detected and closed; a common pattern focuses the existing window via `app.get_webview_window("main").unwrap().set_focus()`. On Linux it uses a DBus service named `org.{id}.SingleInstance` (dots/dashes in the app identifier become underscores); Snap and Flatpak sandboxes block DBus by default and need explicit `slots`/`plugs` (snapcraft.yml) or `--talk-name`/`--own-name` (flatpak manifest) entries naming that service. No capabilities/permissions are needed since it has no JS commands.

# plugin/sql — SQL
File: [plugin/sql.md](plugin/sql.md)

Lets the frontend talk to SQL databases through `sqlx`, supporting SQLite, MySQL, and PostgreSQL drivers gated by Cargo features (`--features sqlite`/`mysql`/`postgres`); all platforms. Crate `tauri-plugin-sql`, npm `@tauri-apps/plugin-sql`. JS: `Database.load('sqlite:test.db' | 'mysql://user:pass@host/db' | 'postgres://...')`, then `db.execute(sql, bindings)`/`db.select(...)`; SQLite/Postgres use `$1,$2,...` placeholders, MySQL uses `?`. SQLite file paths resolve relative to `BaseDirectory::AppConfig`. Supports Rust-defined `Migration { version, description, sql, kind: MigrationKind::Up }` structs registered via `Builder::add_migrations(conn_string, migrations)`, applied automatically via `tauri.conf.json > plugins.sql.preload` or on the client's `load()` call, each inside a rollback-safe transaction. Default permission `sql:default` grants `allow-close`, `allow-load`, `allow-select`; `allow-execute` (for INSERT/UPDATE/DELETE) must be added explicitly.

# plugin/store — Store
File: [plugin/store.md](plugin/store.md)

Persistent JSON key-value store usable from both JS and Rust, backed by a file on disk; all platforms. Crate `tauri-plugin-store`, npm `@tauri-apps/plugin-store`. JS: `load('store.json', { autoSave: false })` returns a `Store` with `set()`/`get()`/`save()` (autoSave debounces writes, default 100ms, or saves on graceful app exit); `LazyStore` defers loading until first access. Rust: `StoreExt`, `app.store("store.json")` shares the same resource-table-backed store JS calls reuse; values must be `serde_json::Value`. Default permission set `store:default` grants nearly every operation — `load`, `get-store`, `set`, `get`, `has`, `delete`, `clear`, `reset`, `keys`, `values`, `entries`, `length`, `reload`, `save`.

# plugin/stronghold — Stronghold
File: [plugin/stronghold.md](plugin/stronghold.md)

Encrypted secret/key storage backed by the IOTA Stronghold engine; all platforms. Crate `tauri-plugin-stronghold`, npm `@tauri-apps/plugin-stronghold`. Must be initialized with a password-hashing closure that returns exactly 32 bytes — use the built-in `Builder::with_argon2(&salt_path)` helper or supply a custom one via `Builder::new(|password| ...)`. Recommend adding `[profile.dev.package.scrypt] opt-level = 3` to `Cargo.toml` to work around a known upstream build-performance bug. JS: `Stronghold.load(vaultPath, password)`, `stronghold.loadClient(name)`/`createClient(name)`, `client.getStore().insert(key, data)`/`.get(key)`/`.remove(key)`, `stronghold.save()`. Default permission set enables most non-destructive commands (`create-client`, `get/save-store-record`, `initialize`, `execute-procedure`, `load-client`, `save-secret`, `save`); `allow-destroy` and `allow-remove-secret`/`allow-remove-store-record` need explicit permission.

# plugin/updater — Updater
File: [plugin/updater.md](plugin/updater.md)

Checks for, downloads, and installs in-app updates from a dynamic server or a static JSON endpoint; desktop only (Windows/Linux/macOS). Crate `tauri-plugin-updater`, npm `@tauri-apps/plugin-updater`. Updates must be signed: generate a keypair with `tauri signer generate -w ~/.tauri/myapp.key`, keep `TAURI_SIGNING_PRIVATE_KEY`(`_PASSWORD`) as build-time env vars (never `.env` files), and configure `tauri.conf.json > plugins.updater.pubkey` + `endpoints` (supporting `{{current_version}}`/`{{target}}`/`{{arch}}` template vars) plus `bundle.createUpdaterArtifacts` (`true` or `"v1Compatible"`). Windows has an `installMode` config (`passive` default, `basicUi`, `quiet`). Server responds `204` (no update) or `200` with `{version, notes, pub_date, url, signature}` JSON, or a static per-platform JSON file for CDN/GitHub-release hosting. JS: `check()`, then `update.downloadAndInstall(onEvent)` (or separate `download()`/`install()`), followed by `relaunch()` from the process plugin. Rust: `UpdaterExt`, `app.updater()?.check().await?`, `update.download_and_install(...)`. Supports runtime endpoint/pubkey overrides, custom target strings, downgrade support via `version_comparator`, and an `on_before_exit` hook (Windows force-quits before installing). Default permission `updater:default` grants `allow-check`, `allow-download`, `allow-install`, `allow-download-and-install`.

# plugin/upload — Upload
File: [plugin/upload.md](plugin/upload.md)

Uploads files from disk to a remote server over HTTP, and downloads files from a remote HTTP server to disk; all platforms. Crate `tauri-plugin-upload`, npm `@tauri-apps/plugin-upload`. JS: `upload(url, filePath, ({progress, total}) => ..., headers?)` and `download(url, filePath, ({progress, total}) => ..., headers?)`, both taking a progress callback reporting bytes transferred vs. total and optional request headers. Default permission set `upload:default` grants both `allow-upload` and `allow-download`.

# plugin/websocket — Websocket
File: [plugin/websocket.md](plugin/websocket.md)

Opens a WebSocket connection from JavaScript using a Rust client under the hood; all platforms. Crate `tauri-plugin-websocket`, npm `@tauri-apps/plugin-websocket`. JS: `WebSocket.connect('ws://127.0.0.1:8080')`, `ws.addListener(msg => ...)` (returns a remove-listener function), `ws.send('Hello World!')`, `ws.disconnect()`. Default permission set `websocket:default` grants `allow-connect` and `allow-send`.

# plugin/window-state — Window State
File: [plugin/window-state.md](plugin/window-state.md)

Saves window positions and sizes on close and restores them on the next launch; desktop only (Windows/Linux/macOS). Crate `tauri-plugin-window-state` (target `cfg(any(target_os = "macos", windows, target_os = "linux"))`), npm `@tauri-apps/plugin-window-state`. State restoration happens after window creation, so set `visible: false` when creating the window to avoid a flash of the default position/size before the plugin shows it. JS: `saveWindowState(StateFlags.ALL)`, `restoreStateCurrent(StateFlags.ALL)`. Rust: `AppHandleExt.save_window_state(StateFlags::all())`, `WindowExt.restore_state(StateFlags::all())`. Default permission set `window-state:default` grants `allow-filename`, `allow-restore-state`, `allow-save-window-state`.

# reference/cli — Command Line Interface
File: [reference/cli.md](reference/cli.md)

Full reference for the `tauri` CLI, the tool used throughout the development lifecycle. Subcommands: `init` (scaffold a Tauri project in an existing directory), `dev` (run in development mode), `build` (build release bundles and installers), `bundle` (package an already-built app), `android`/`android init`/`android dev`/`android build`/`android run`, `ios`/`ios init`/`ios dev`/`ios build`/`ios run`, `migrate` (v1 to v2), `info` (environment/Rust/Node diagnostics), `add`/`remove` (manage plugins), `plugin` (`new`, `init`, `android`, `android init`, `ios`, `ios init`), `icon` (generate app icons), `signer` (`sign`, `generate` updater keys), `completions` (shell completions), `permission` (`new`, `add`, `rm`, `ls`), `capability` (`new`), and `inspect` (`wix-upgrade-code`). Each subcommand section documents its flags and arguments. Open this when you need exact CLI flags for any Tauri command.

# reference/config — Configuration
File: [reference/config.md](reference/config.md)

Full schema reference for `tauri.conf.json` (also usable as `tauri.conf.json5` or `Tauri.toml`), including platform-specific overrides like `tauri.macos.conf.json`. Top-level keys are `app` (AppConfig: windows, security/CSP, tray, `withGlobalTauri`), `build` (BuildConfig: `devUrl`, `frontendDist`, `beforeDevCommand`, `beforeBuildCommand`), `bundle` (BundleConfig: `targets`, `icon`, per-platform `windows`/`macOS`/`linux`/`android`/`iOS` bundler settings including NSIS/WiX/DMG/DEB/RPM/AppImage), `identifier` (required reverse-domain app id), `mainBinaryName`, `plugins`, `productName`, and `version`. The large Definitions section documents every nested type in detail: `WindowConfig` (size, position, decorations, effects, titlebar), `SecurityConfig`/`Csp`, `MacConfig`, `WindowsConfig`, `LinuxConfig`, `AndroidConfig`, `IosConfig`, `Capability`, `TrayIconConfig`, `Updater`, and more. Consult it whenever you need an exact config key, its type, default, or platform behavior.

# reference/environment-variables — Environment Variables
File: [reference/environment-variables.md](reference/environment-variables.md)

Catalogs every environment variable read by the Tauri CLI and core crates, split into "Tauri CLI" and "Tauri CLI Hook Commands" groups. CLI-input variables include `CI`, `TAURI_CLI_CONFIG_DEPTH`, `TAURI_CLI_PORT`, `TAURI_CLI_WATCHER_IGNORE_FILENAME`, `TAURI_CLI_NO_DEV_SERVER_WAIT`, `TAURI_LINUX_AYATANA_APPINDICATOR`, updater/code-signing vars (`TAURI_SIGNING_PRIVATE_KEY`, `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`, `TAURI_SIGNING_RPM_KEY*`, `TAURI_WINDOWS_SIGNTOOL_PATH`), Apple notarization vars (`APPLE_CERTIFICATE`, `APPLE_ID`, `APPLE_PASSWORD`, `APPLE_TEAM_ID`, `APPLE_API_KEY`, `APPLE_API_ISSUER`, `APPLE_SIGNING_IDENTITY`, `APPLE_DEVELOPMENT_TEAM`), and mobile project paths (`TAURI_ANDROID_PROJECT_PATH`, `TAURI_IOS_PROJECT_PATH`). Hook-command variables (set during `beforeDevCommand`/`beforeBuildCommand`) include `TAURI_ENV_DEBUG`, `TAURI_ENV_TARGET_TRIPLE`, `TAURI_ENV_ARCH`, `TAURI_ENV_PLATFORM`, `TAURI_ENV_PLATFORM_VERSION`, and `TAURI_ENV_FAMILY`. Check here when configuring CI, code signing, or conditional frontend build scripts.

# reference/acl/capability — Capability
File: [reference/acl/capability.md](reference/acl/capability.md)

Defines the `Capability` JSON structure that grants windows/webviews access to the IPC layer. Object properties: `identifier` (required, unique name), `description`, `windows` and `webviews` (string/glob lists selecting targets), `permissions` (required array of `PermissionEntry`, each a plain identifier string like `core:default` or an object with `identifier`/`allow`/`deny` to extend a permission's scope), `platforms` (restrict to `macOS`/`windows`/`linux`/`android`/`iOS`), `local` (boolean, defaults true), and `remote` (`CapabilityRemote` with a `urls` array of URLPattern strings for granting remote content access). Also documents the shared `Identifier`, `Target`, `Number`, and `Value` types used across ACL files. Read this when writing or debugging a capability file that binds permissions to specific windows/webviews.

# reference/acl/permission — Permission
File: [reference/acl/permission.md](reference/acl/permission.md)

Defines the `Permission` JSON structure used to describe explicit command privileges. Object properties: `identifier` (required), `description`, `commands` (a `Commands` object with `allow`/`deny` string arrays of command names, deny takes priority on conflict), `scope` (a `Scopes` object with `allow`/`deny` arrays of `Value` for fine-grained per-command data control), `platforms`, and `version`. Also documents the shared `Scopes`, `Target`, `Number`, and `Value` types. Open this when authoring a custom permission file (e.g. via `tauri permission new`) or interpreting an existing plugin/core permission definition.

# reference/acl/scope — Scope
File: [reference/acl/scope.md](reference/acl/scope.md)

Documents the `Scope` object used inside a `Permission` to pass fine-grained, command-specific allow/deny data (e.g. filesystem path patterns) that the command implementation enforces at runtime. Structure: `allow` and `deny` arrays of `Value`, where `deny` takes priority. Also defines the generic ACL `Value` type (null, boolean, `Number`, string, array, or map) and `Number` (int64 or double). Short reference to consult when writing a scope block such as `{ "allow": [{ "path": "$HOME/**" }], "deny": [{ "path": "$HOME/secret.txt" }] }`.

# reference/acl/core-permissions — Core Permissions
File: [reference/acl/core-permissions.md](reference/acl/core-permissions.md)

Exhaustive list of every permission exposed by Tauri core (not plugins), organized by module: App, Event, Image, Menu, Path, Resources, Tray, Webview, and Window. Opens with the `core:default` permission set (which pulls in `core:app:default`, `core:event:default`, `core:image:default`, `core:menu:default`, `core:path:default`, `core:resources:default`, `core:tray:default`, `core:webview:default`, `core:window:default`). Each module section then lists its own default permission (e.g. `core:app:default` includes `allow-version`, `allow-name`, `allow-tauri-version`, etc.) and a full permission table of individual `allow-*`/`deny-*` identifiers with descriptions — around 33 App, 9 Event, 11 Image, 45 Menu, 17 Path, 3 Resources, 25 Tray, 37 Webview, and 159 Window permissions. Use this to find the exact permission string to add to a capability for a specific core command (e.g. `core:window:allow-set-title`).

# reference/webview-versions — Webview Versions
File: [reference/webview-versions.md](reference/webview-versions.md)

Explains which browser engine backs each platform's webview and how to determine its version: WebView2/Chromium on Windows (self-updating, preinstalled on Windows 11), Android System WebView/Chromium (device-dependent, checked via Android developer settings or Web Inspector), and WebKit on macOS (via WKWebView), iOS, and Linux (via webkitgtk). Covers how to decode WebKit's 5-segment version numbers and the `SYSTEM_VERSION_PREFIX`, includes lookup commands (e.g. the `awk`/`CFBundleVersion` command for macOS), and provides large reference tables mapping macOS versions to WebKit/Safari versions and common Linux distros to their `webkitgtk`/WebKit/Safari-equivalent versions. Consult this when you need to know what web platform features are safe to use given a target OS/webview version.

# reference/javascript/api — @tauri-apps/api
File: [reference/javascript/api.md](reference/javascript/api.md)

Top-level entry point for the `@tauri-apps/api` package, which re-exports every namespace module as a single object (`import { event, window, path } from '@tauri-apps/api'`), or via the global `window.__TAURI__` object when `app.withGlobalTauri` is enabled. Lists and links to all namespace modules covered by this docs set: `app`, `core`, `dpi`, `event`, `image`, `menu`, `mocks`, `path`, `tray`, `webview`, `webviewWindow`, and `window`. Use this as the starting index when you're unsure which specific namespace page holds the API you need.

# reference/javascript/api/namespaceapp — app
File: [reference/javascript/api/namespaceapp.md](reference/javascript/api/namespaceapp.md)

Covers `@tauri-apps/api/app`: application metadata and lifecycle APIs. Enum `BundleType` and type `DataStoreIdentifier`/`OnBackButtonPressPayload`. Functions: `getName()`, `getVersion()`, `getTauriVersion()`, `getIdentifier()`, `getBundleType()`, `defaultWindowIcon()`, `show()`/`hide()` (macOS dock), `setDockVisibility()`, `setTheme()`, `exit()`, `supportsMultipleWindows()`, `onBackButtonPress()` (Android), and data-store management (`fetchDataStoreIdentifiers()`, `removeDataStore()`). Open this when you need app version/identifier info, want to control dock visibility or theme, exit the app programmatically, or manage WebView2/WKWebView data stores.

# reference/javascript/api/namespacecore — core
File: [reference/javascript/api/namespacecore.md](reference/javascript/api/namespacecore.md)

Covers `@tauri-apps/api/core`, the module for invoking custom Rust commands. Classes: `Channel` (stream values from Rust to frontend via `onmessage`), `PluginListener` (handle returned by `addPluginListener`, call `unregister()`), and `Resource` (base class for rust-backed resources like `Menu`, `TrayIcon`, `Image`, `Webview`, closed via `.close()`). Types: `InvokeOptions`, `InvokeArgs`, `PermissionState`. Functions: `invoke()` (call a command), `isTauri()`, `convertFileSrc()` (device path to webview-loadable URL), `transformCallback()`, `addPluginListener()`, `checkPermissions()`, and `requestPermissions()` (plugin permission state). This is the primary file for anything touching `invoke`, IPC channels, or plugin permission checks from JS.

# reference/javascript/api/namespacedpi — dpi
File: [reference/javascript/api/namespacedpi.md](reference/javascript/api/namespacedpi.md)

Covers `@tauri-apps/api/dpi`, defining size/position value types shared across window, webview, and monitor APIs: `LogicalPosition`, `LogicalSize`, `PhysicalPosition`, `PhysicalSize` (concrete classes with x/y or width/height), plus the union types `Position` and `Size` that wrap either variant. Explains the logical-vs-physical pixel distinction driven by device scale factor. Reference this whenever a window/webview/monitor API expects or returns a position or size value and you need to know which unit and constructor to use.

# reference/javascript/api/namespaceevent — event
File: [reference/javascript/api/namespaceevent.md](reference/javascript/api/namespaceevent.md)

Covers `@tauri-apps/api/event`, the pub/sub system for emitting events to and listening for events from the Rust backend. Enum `TauriEvent` lists all built-in event names (e.g. `WINDOW_RESIZED`, `WINDOW_DESTROYED`, `DRAG_DROP`) that back the `on*` helper methods on `Window`/`Webview`. Interface `Event`/`Options`, types `EventCallback`, `EventName`, `EventTarget`, `UnlistenFn`. Functions: `listen()` (subscribe, returns an unlisten function), `once()` (subscribe for a single occurrence), `emit()` (broadcast to all listeners), and `emitTo()` (target a specific window/webview/label). Use this when you need to wire up custom or built-in event communication between frontend and backend.

# reference/javascript/api/namespaceimage — image
File: [reference/javascript/api/namespaceimage.md](reference/javascript/api/namespaceimage.md)

Covers `@tauri-apps/api/image`, for loading and inspecting images used as window icons, tray icons, and menu item icons. Class `Image` (RGBA image, row-major top-to-bottom) with constructors `Image.new()` (raw RGBA, no extra feature needed), `Image.fromBytes()`, and `Image.fromPath()` (PNG/ICO decoding, requires the `image-png`/`image-ico` Cargo features). Interface `ImageSize`, type `JsImage`, the `MenuIcon` variant type, and function `transformImage()`. Instances can be passed to `Window.setIcon`, `TrayIcon.setIcon`, or icon menu items. Open this when setting or reading any icon image in a Tauri app.

# reference/javascript/api/namespacemenu — menu
File: [reference/javascript/api/namespacemenu.md](reference/javascript/api/namespacemenu.md)

Covers `@tauri-apps/api/menu` for building native application, window, and context menus. Enum `NativeIcon` (macOS-only preset icons for menu items). Classes: `Menu` (menu bar / global macOS menubar, containing `Submenu`s), `Submenu`, `MenuItem`, `CheckMenuItem`, `IconMenuItem`, `PredefinedMenuItem` (native items like copy/paste/quit), each with constructors, accessors (`id`, `rid`), and item-management methods (append/prepend/insert/remove/items). Interfaces/options: `AboutMetadata`, `MenuOptions`, `SubmenuOptions`, `MenuItemOptions`, `CheckMenuItemOptions`, `IconMenuItemOptions`, `PredefinedMenuItemOptions`. Use this when building a Menu/Submenu tree, wiring up menu item click handlers, or configuring native predefined items.

# reference/javascript/api/namespacemocks — mocks
File: [reference/javascript/api/namespacemocks.md](reference/javascript/api/namespacemocks.md)

Covers `@tauri-apps/api/mocks`, test helpers that stand in for the Tauri backend in unit tests (also available as `window.__TAURI__.mocks` when `app.withGlobalTauri` is set). Interface `MockIPCOptions`. Functions: `mockIPC()` (intercept `invoke()` calls with a custom handler), `mockWindows()` (fake the set of existing windows), `mockConvertFileSrc()`, and `clearMocks()` (reset all mocks, typically in `afterEach`). Includes a vitest example combining `mockIPC` with `invoke` and `clearMocks`. Open this when writing frontend unit tests that call Tauri commands without a real backend.

# reference/javascript/api/namespacepath — path
File: [reference/javascript/api/namespacepath.md](reference/javascript/api/namespacepath.md)

Covers `@tauri-apps/api/path`, utilities for working with file and directory paths, mirroring Node's `path` module plus OS-specific directory lookups. Enum `BaseDirectory`. Functions include path manipulation (`join()`, `resolve()`, `normalize()`, `dirname()`, `basename()`, `extname()`, `isAbsolute()`, `delimiter()`, `sep()`) and OS directory getters: `appConfigDir()`, `appDataDir()`, `appLocalDataDir()`, `appCacheDir()`, `appLogDir()`, `audioDir()`, `cacheDir()`, `configDir()`, `dataDir()`, `desktopDir()`, `documentDir()`, `downloadDir()`, `executableDir()`, `fontDir()`, `homeDir()`, `localDataDir()`, `pictureDir()`, `publicDir()`, `resourceDir()`/`resolveResource()`, `runtimeDir()`, `tempDir()`, `templateDir()`, and `videoDir()`. Has a Platform-specific section noting per-OS availability. Use this whenever you need the correct cross-platform path/directory for app config, cache, data, or bundled resources.

# reference/javascript/api/namespacetray — tray
File: [reference/javascript/api/namespacetray.md](reference/javascript/api/namespacetray.md)

Covers `@tauri-apps/api/tray`, for creating and manipulating system tray (menu bar / notification area) icons. Class `TrayIcon` (a `Resource` subclass; created via `TrayIcon.new(options)`, closed via `.close()`) with methods to update its icon, menu, tooltip, title, and click behavior. Interface/type `TrayIconOptions`, `TrayIconEvent`, `TrayIconEventBase`, `TrayIconEventType`, `TrayIconClickEvent`, plus `MouseButton` and `MouseButtonState` enums for interpreting click events. Open this when adding or updating a system tray icon, its context menu, or handling tray click/hover events.

# reference/javascript/api/namespacewebview — webview
File: [reference/javascript/api/namespacewebview.md](reference/javascript/api/namespacewebview.md)

Covers `@tauri-apps/api/webview`, for creating webviews and manipulating the current one (as opposed to the window hosting it). Class `Webview` (creating a new child webview via `new Webview(...)` requires the `unstable` Cargo feature; getting a handle via `getByLabel`/`getCurrentWebview`/`getAllWebviews` and instance methods do not) with methods like `close()`, `hide()`/`show()`, `setPosition()`, `setSize()`, `setZoom()`, `setBackgroundColor()`, `setFocus()`, `reparent()`, `clearAllBrowsingData()`, `emit()`/`emitTo()`, `listen()`/`once()`, and `onDragDropEvent()`. Interface `WebviewOptions` (url, x/y/width/height, transparent, devtools, incognito, proxyUrl, userAgent, dataDirectory, dataStoreIdentifier, scrollBarStyle, and more). Types `Color`, `DragDropEvent`. Functions `getAllWebviews()`, `getCurrentWebview()`. Use this for low-level webview creation/manipulation independent of window management; note `core:webview:default` only grants the getter methods.

# reference/javascript/api/namespacewebviewwindow — webviewWindow
File: [reference/javascript/api/namespacewebviewwindow.md](reference/javascript/api/namespacewebviewwindow.md)

Covers `@tauri-apps/api/webviewWindow`, the stable, common-case API for creating a window that hosts a single webview (combining `Window` and `Webview` behavior). Class `WebviewWindow` (constructed via `new WebviewWindow(label, options)`; creating a window requires `core:webview:allow-create-webview-window`, not included in `core:webview:default`) exposes the full merged method surface: window control (`close()`, `minimize()`/`maximize()`, `setTitle()`, `setSize()`/`setPosition()`, `setFullscreen()`, `setAlwaysOnTop()`, `setDecorations()`, `setIcon()`, effects, badges, progress bar) plus webview control (`setZoom()`, `reparent()`, `clearAllBrowsingData()`, drag/drop and navigation events). Functions `getAllWebviewWindows()`, `getCurrentWebviewWindow()`. This is the primary file to reach for when creating or controlling app windows/webviews together (most everyday window code uses this rather than the separate `window`/`webview` namespaces).

# reference/javascript/api/namespacewindow — window
File: [reference/javascript/api/namespacewindow.md](reference/javascript/api/namespacewindow.md)

Covers `@tauri-apps/api/window`, for creating windows and manipulating the current window (window chrome/state, independent of the hosted webview; `WebviewWindow` extends this class). Enums: `BackgroundThrottlingPolicy`, `Effect` (macOS/Windows visual effects like Acrylic, Mica, Blur, Sidebar), `EffectState`, `ProgressBarStatus`, `ScrollBarStyle`, `UserAttentionType`, `CursorIcon`, `Theme`, `TitleBarStyle`. Class `Window` with a huge method surface: lifecycle (`close()`, `destroy()`, `show()`/`hide()`), geometry (`setSize()`, `setPosition()`, `setMinSize()`/`setMaxSize()`, `center()`, `innerSize()`/`outerSize()`), state (`maximize()`/`minimize()`/`toggleMaximize()`, `setFullscreen()`, `setAlwaysOnTop()`/`setAlwaysOnBottom()`, `setResizable()`, `setDecorations()`), interaction (`setCursorIcon()`, `setCursorGrab()`, `startDragging()`/`startResizeDragging()`, `requestUserAttention()`), platform extras (`setBadgeCount()`, `setProgressBar()`, `setSkipTaskbar()`, `setEffects()`, `setTitleBarStyle()`, `setVisibleOnAllWorkspaces()`), events (`listen()`, `once()`, `onCloseRequested()`, `onResized()`, `onMoved()`, `onFocusChanged()`, `onScaleChanged()`, `onThemeChanged()`, `onDragDropEvent()`), and statics `getAll()`/`getByLabel()`/`getCurrent()`/`getFocusedWindow()`. Interfaces `Monitor`, `WindowOptions`, `WindowSizeConstraints`, `CloseRequestedEvent`, `ProgressBarState`, `ScaleFactorChanged`. Functions `availableMonitors()`, `currentMonitor()`, `primaryMonitor()`, `monitorFromPoint()`, `cursorPosition()`, `getAllWindows()`, `getCurrentWindow()`. Reach for this when you need low-level window-only control or monitor/cursor queries not exposed on `webviewWindow`.

# reference/javascript/autostart — @tauri-apps/plugin-autostart
File: [reference/javascript/autostart.md](reference/javascript/autostart.md)

Controls whether the app launches automatically at system login. Imported from `@tauri-apps/plugin-autostart`, the module exposes just three async functions: `enable()`, `disable()`, and `isEnabled()`, all Promise-based with no parameters. There are no interfaces, enums, or events. See plugin/autostart.md for setup and platform configuration.

# reference/javascript/barcode-scanner — @tauri-apps/plugin-barcode-scanner
File: [reference/javascript/barcode-scanner.md](reference/javascript/barcode-scanner.md)

Scans barcodes and QR codes on mobile using the device camera, imported from `@tauri-apps/plugin-barcode-scanner`. Exports `scan(options?)` to start a scan and return a `Scanned` result (content, format, bounds), plus `cancel()`, `checkPermissions()`, `requestPermissions()`, and `openAppSettings()` for camera permission handling. The `Format` enum lists supported symbologies (QRCode, EAN13, EAN8, Code128, Code39, Codabar, DataMatrix, PDF417, UPC_A/UPC_E, GS1 variants, etc.), and `ScanOptions`/`PermissionState` round out the types. See plugin/barcode-scanner.md for usage.

# reference/javascript/biometric — @tauri-apps/plugin-biometric
File: [reference/javascript/biometric.md](reference/javascript/biometric.md)

Prompts the OS-level biometric authenticator (Touch ID, Face ID, Android biometric/Iris) from `@tauri-apps/plugin-biometric`. Key exports are `authenticate(reason, options?)` to trigger a system prompt and `checkStatus()` to inspect availability via the `Status` interface (`isAvailable`, `biometryType`, `error`, `errorCode`). The `BiometryType` enum distinguishes None/TouchID/FaceID/Iris, and `AuthOptions` configures dialog text, fallback, and confirmation behavior. See plugin/biometric.md for setup details.

# reference/javascript/cli — @tauri-apps/plugin-cli
File: [reference/javascript/cli.md](reference/javascript/cli.md)

Parses command-line arguments passed to the app, based on the `tauri.cli` schema defined in `tauri.conf.json`. Imported from `@tauri-apps/plugin-cli`, its single function `getMatches()` returns a `CliMatches` object containing `args` (a record of `ArgMatch`, each with `value` and `occurrences`) and an optional `subcommand` (`SubcommandMatch`, with its own nested `matches`). Useful for building apps that also behave as CLI tools. See plugin/cli.md for configuration.

# reference/javascript/clipboard-manager — @tauri-apps/plugin-clipboard-manager
File: [reference/javascript/clipboard-manager.md](reference/javascript/clipboard-manager.md)

Reads and writes the system clipboard via `@tauri-apps/plugin-clipboard-manager`. Functions cover plain text (`readText()`, `writeText(text, opts?)`), HTML (`writeHtml(html, altText?)`, read back only as text), images (`readImage()`, `writeImage(image)` accepting a buffer, `Image`, or number array), and `clear()`. Image and HTML clipboard operations are desktop-only (not supported on Android/iOS). See plugin/clipboard-manager.md for examples.

# reference/javascript/deep-link — @tauri-apps/plugin-deep-link
File: [reference/javascript/deep-link.md](reference/javascript/deep-link.md)

Handles custom URL-scheme deep links into the app, imported from `@tauri-apps/plugin-deep-link`. `getCurrent()` returns the URLs that launched the app (check on startup), `onOpenUrl(handler)` listens for the `deep-link://new-url` event while running, and `register(protocol)`/`unregister(protocol)`/`isRegistered(protocol)` manage protocol registration dynamically (desktop Windows/Linux only; macOS/Android/iOS register schemes at build time instead). See plugin/deep-link.md for platform-specific setup.

# reference/javascript/dialog — @tauri-apps/plugin-dialog
File: [reference/javascript/dialog.md](reference/javascript/dialog.md)

Native file pickers and message dialogs from `@tauri-apps/plugin-dialog`. `open(options?)` and `save(options?)` show file/directory selection dialogs configured via `OpenDialogOptions`/`SaveDialogOptions` and `DialogFilter`; `message()`, `ask()`, and `confirm()` show OS message boxes with configurable buttons (`MessageDialogOptions`, `ConfirmDialogOptions`, `MessageDialogButtons` types) and return a `MessageDialogResult`. Also covers mobile-specific options like `PickerMode` and `FileAccessMode` (copy vs. scoped access). See plugin/dialog.md for usage patterns.

# reference/javascript/fs — @tauri-apps/plugin-fs
File: [reference/javascript/fs.md](reference/javascript/fs.md)

Full filesystem access from `@tauri-apps/plugin-fs`, scoped by glob-pattern permissions and the `BaseDirectory` enum (AppData, AppConfig, Download, Document, Temp, Resource, and many more standard directories). Exports functions for reading/writing (`readFile`, `readTextFile`, `readTextFileLines`, `writeFile`, `writeTextFile`, `open` returning a `FileHandle` class with `read`/`write`/`seek`/`stat`/`truncate`/`close`), directory and metadata ops (`readDir`, `mkdir`, `exists`, `stat`, `lstat`, `size`, `copyFile`, `rename`, `remove`), filesystem watching (`watch`, `watchImmediate` with `WatchEventKind` variants), and iOS security-scoped resource helpers. Numerous `*Options` interfaces (`ReadFileOptions`, `WriteFileOptions`, `MkdirOptions`, `WatchOptions`, etc.) configure each call. See plugin/fs.md for the scope/permission model.

# reference/javascript/geolocation — @tauri-apps/plugin-geolocation
File: [reference/javascript/geolocation.md](reference/javascript/geolocation.md)

Retrieves and watches device GPS location, imported from `@tauri-apps/plugin-geolocation`. `getCurrentPosition(options?)` and `watchPosition(options, cb)`/`clearWatch(channelId)` return a `Position` (containing `Coordinates`: latitude, longitude, accuracy, altitude, heading, speed). `checkPermissions()` and `requestPermissions(permissions)` manage the `location`/`coarseLocation` permission types via `PermissionStatus`/`PermissionType`. See plugin/geolocation.md for platform permission notes.

# reference/javascript/global-shortcut — @tauri-apps/plugin-global-shortcut
File: [reference/javascript/global-shortcut.md](reference/javascript/global-shortcut.md)

Registers OS-wide keyboard shortcuts that fire even when the app isn't focused, from `@tauri-apps/plugin-global-shortcut`. `register(shortcuts, handler)` binds one or more accelerator strings (e.g. `"CommandOrControl+Shift+C"`) to a `ShortcutHandler` callback receiving a `ShortcutEvent` (id, shortcut, pressed/released state); `unregister(shortcuts)`, `unregisterAll()`, and `isRegistered(shortcut)` round out the API. See plugin/global-shortcut.md for accelerator syntax.

# reference/javascript/haptics — @tauri-apps/plugin-haptics
File: [reference/javascript/haptics.md](reference/javascript/haptics.md)

Triggers device haptic feedback and vibration on mobile via `@tauri-apps/plugin-haptics`. Exports `vibrate(duration)`, `impactFeedback(style)` (using the `ImpactFeedbackStyle` type: light/medium/heavy/soft/rigid), `notificationFeedback(type)` (`NotificationFeedbackType`: success/warning/error), and `selectionFeedback()`, all returning a `Result<null, never>` wrapped in a Promise. See plugin/haptics.md for platform coverage.

# reference/javascript/http — @tauri-apps/plugin-http
File: [reference/javascript/http.md](reference/javascript/http.md)

A Rust-backed `fetch()` replacement from `@tauri-apps/plugin-http`, letting requests bypass CORS while enforcing a URL-glob allow/deny scope (`http:default` permission). The single `fetch(input, init?)` function accepts standard `Request`/`URL`/string input plus `RequestInit` merged with `ClientOptions` (timeouts, redirect limits, `Proxy`/`ProxyConfig`, and `DangerousSettings` for disabling TLS/hostname verification), returning a standard `Response`. See plugin/http.md for the scope configuration format.

# reference/javascript/log — @tauri-apps/plugin-log
File: [reference/javascript/log.md](reference/javascript/log.md)

Structured logging to console, file, and custom sinks via `@tauri-apps/plugin-log`. Provides level-specific functions `trace()`, `debug()`, `info()`, `warn()`, `error()` (each taking a message and `LogOptions` with `file`/`line`/`keyValues`), the `LogLevel` enum, and listener attachment via `attachConsole()` (mirror Rust-side logs to the devtools console) and `attachLogger(fn)` (custom handler for every log entry). See plugin/log.md for configuring log targets/rotation.

# reference/javascript/nfc — @tauri-apps/plugin-nfc
File: [reference/javascript/nfc.md](reference/javascript/nfc.md)

Reads and writes NFC tags on Android (and iOS scanning) via `@tauri-apps/plugin-nfc`. `scan(kind, options?)` (filtered by `ScanKind`/`UriFilter`/`TechKind`) returns a `Tag` containing `TagRecord`s; `write(records, options?)` writes `NFCRecord[]` built with helpers `record()`, `textRecord()`, and `uriRecord()`. `isAvailable()` checks hardware support, and the `NFCTypeNameFormat` and `TechKind` enums classify NDEF record types and Android tech filters. See plugin/nfc.md for Android tech-list matching semantics.

# reference/javascript/notification — @tauri-apps/plugin-notification
File: [reference/javascript/notification.md](reference/javascript/notification.md)

Sends OS toast notifications (also usable via the Web Notification API) from `@tauri-apps/plugin-notification`. Central pieces are `sendNotification(options)` with the `Options` interface (title, body, icon, attachments, actions, `channelId`), the `Schedule` class (`Schedule.at/every/interval` for delayed or recurring notifications), and management functions `active()`, `pending()`, `cancel()`, `cancelAll()`, `removeActive()`, `removeAllActive()`. Android notification channels are managed with `createChannel()`, `channels()`, `removeChannel()` (using `Importance`/`Visibility` enums), and interactive buttons via `registerActionTypes()` plus `onAction()`/`onNotificationReceived()` listeners. Permission is checked/requested with `isPermissionGranted()`/`requestPermission()`. See plugin/notification.md for scheduling and channel examples.

# reference/javascript/opener — @tauri-apps/plugin-opener
File: [reference/javascript/opener.md](reference/javascript/opener.md)

Opens files and URLs with the system's default (or a specified) application, imported from `@tauri-apps/plugin-opener`. `openPath(path, openWith?)` opens a filesystem path, `openUrl(url, openWith?)` opens a URL (mobile supports an `inAppBrowser` target), and `revealItemInDir(path)` shows a file in the OS file explorer (desktop only). Access is restricted by a scope regex validating URLs/paths (`open: true` or a custom pattern). See plugin/opener.md for scope configuration.

# reference/javascript/os — @tauri-apps/plugin-os
File: [reference/javascript/os.md](reference/javascript/os.md)

Operating-system utility functions from `@tauri-apps/plugin-os`: `platform()`, `type()`, `arch()`, `family()`, `version()`, `eol()`, `exeExtension()` are synchronous, while `hostname()` and `locale()` are async. Types `Platform`, `OsType`, `Arch`, and `Family` enumerate the possible return values (e.g. linux/macos/windows/ios/android, x86_64/aarch64, unix/windows). Useful for platform-conditional logic in shared frontend code. See plugin/os.md for examples.

# reference/javascript/positioner — @tauri-apps/plugin-positioner
File: [reference/javascript/positioner.md](reference/javascript/positioner.md)

Moves app windows to well-known screen or tray-relative positions, imported from `@tauri-apps/plugin-positioner`. `moveWindow(to)` and `moveWindowConstrained(to)` (which keeps the window within screen bounds for tray positions) both take a `Position` enum value such as `TopLeft`, `BottomCenter`, `Center`, or tray-relative values like `TrayBottomLeft`/`TrayCenter`. `handleIconState(event)` integrates with tray icon click events. See plugin/positioner.md for tray-menu window positioning patterns.

# reference/javascript/process — @tauri-apps/plugin-process
File: [reference/javascript/process.md](reference/javascript/process.md)

Controls the current app process via `@tauri-apps/plugin-process`. Just two functions: `exit(code?)` terminates the app immediately with the given exit code (default 0), and `relaunch()` exits and restarts the app—commonly used after applying an update. See plugin/process.md for usage alongside the updater plugin.

# reference/javascript/shell — @tauri-apps/plugin-shell
File: [reference/javascript/shell.md](reference/javascript/shell.md)

Spawns child processes/sidecars and opens files or URLs with the default app, from `@tauri-apps/plugin-shell`. The `Command` class (extends `EventEmitter`, static `Command.create()`/`Command.sidecar()`) configures and `execute()`s or `spawn()`s a process, returning a `Child` handle (`write()`, `kill()`) and streaming `stdout`/`stderr` events (`CommandEvents`, `OutputEvents`, `SpawnOptions`, `ChildProcess`, `TerminatedPayload`); the module-level `open(path, openWith?)` opens paths/URLs like the opener plugin. Both program execution and `open` are restricted by scope configuration (allowed program names, fixed/validated args, or URL regex). See plugin/shell.md for scope examples and sidecar setup.

# reference/javascript/sql — @tauri-apps/plugin-sql
File: [reference/javascript/sql.md](reference/javascript/sql.md)

SQL database access (SQLite, MySQL, Postgres) via `@tauri-apps/plugin-sql`. The default-exported `Database` class is obtained with `Database.load(path)` (async, connects immediately) or `Database.get(path)` (sync, defers connection); instance methods `execute(query, bindValues?)` (INSERT/UPDATE, returns `QueryResult` with `rowsAffected`/`lastInsertId`), `select<T>(query, bindValues?)`, and `close(db?)` cover querying. SQLite paths must start with `sqlite:` and are relative to the app data directory. See plugin/sql.md for driver-specific placeholder syntax (`$1` vs `?`).

# reference/javascript/store — @tauri-apps/plugin-store
File: [reference/javascript/store.md](reference/javascript/store.md)

A persistent key-value store backed by a JSON file on disk, from `@tauri-apps/plugin-store`. `LazyStore` (client-side lazy init) and `Store` (extends `Resource`, obtained via `Store.load()`/`Store.get()` or the module functions `load(path, options?)`/`getStore(path)`) share the same API: `get`, `set`, `has`, `delete`, `clear`, `keys`, `values`, `entries`, `length`, `save`, `reload`, `reset`, and change listeners `onChange`/`onKeyChange`. `StoreOptions` and `ReloadOptions` configure autosave and reload behavior. See plugin/store.md for LazyStore vs. Store usage guidance.

# reference/javascript/stronghold — @tauri-apps/plugin-stronghold
File: [reference/javascript/stronghold.md](reference/javascript/stronghold.md)

Encrypted secret storage using the IOTA Stronghold engine, imported from `@tauri-apps/plugin-stronghold`. `Stronghold.load(path, password)` opens/creates a snapshot; `Client`/`Vault`/`Store`/`Location` classes manage isolated secret containers—`Vault` holds write-only secrets manipulated via cryptographic procedures (`generateBIP39`, `recoverBIP39`, `deriveSLIP10`, `generateSLIP10Seed`, `getEd25519PublicKey`, `signEd25519`) while `Store` is a plain get/insert/remove key-value area. Networking types (`NetworkConfig`, `Permissions`, `ConnectionLimits`, `PeerAddress`) support peer-to-peer stronghold sync. See plugin/stronghold.md for the security model and setup.

# reference/javascript/updater — @tauri-apps/plugin-updater
File: [reference/javascript/updater.md](reference/javascript/updater.md)

Checks for and installs application updates via `@tauri-apps/plugin-updater`. `check(options?)` (configured with `CheckOptions`: headers, proxy, target, timeout) resolves to an `Update` instance (extends `Resource`, exposing `version`, `currentVersion`, `body`, `date`, `rawJson`) or `null`; call `update.download(onEvent?, options?)` and `update.install(options?)` separately, or `downloadAndInstall(onEvent?, options?)` together, tracking progress via the `DownloadEvent` union (Started/Progress/Finished). See plugin/updater.md for update server/signing setup.

# reference/javascript/upload — @tauri-apps/plugin-upload
File: [reference/javascript/upload.md](reference/javascript/upload.md)

Uploads and downloads files with progress reporting, from `@tauri-apps/plugin-upload`. `upload(url, filePath, progressHandler?, headers?, method?)` streams a local file to an HTTP endpoint using the `HttpMethod` enum (Post/Put/Patch) and returns the response body as a string; `download(url, filePath, progressHandler?, headers?, body?)` streams a remote resource to a local file. Both accept a `Map` of headers and an optional progress callback. See plugin/upload.md for progress-handler examples.

# reference/javascript/websocket — @tauri-apps/plugin-websocket
File: [reference/javascript/websocket.md](reference/javascript/websocket.md)

A WebSocket client that runs through the Rust backend, imported from `@tauri-apps/plugin-websocket`. The default-exported class is created via the static `connect(url, config?)` method (config uses `ConnectionConfig`: buffer sizes, headers, frame limits) and offers `send(message)`, `addListener(cb)`, and `disconnect()`. Messages are typed with the `Message`/`MessageKind` union (Text, Binary, Ping, Pong, Close with an optional `CloseFrame`). See plugin/websocket.md for connection lifecycle handling.

# reference/javascript/window-state — @tauri-apps/plugin-window-state
File: [reference/javascript/window-state.md](reference/javascript/window-state.md)

Persists and restores window size, position, and state across app launches, from `@tauri-apps/plugin-window-state`. `saveWindowState(flags?)` writes all open windows' state to disk; `restoreState(label, flags?)` and `restoreStateCurrent(flags?)` reload it for a named or the current window; `filename()` returns the storage file's name. The `StateFlags` enum (`SIZE`, `POSITION`, `MAXIMIZED`, `VISIBLE`, `DECORATIONS`, `FULLSCREEN`, `ALL`) selects which attributes to persist/restore. See plugin/window-state.md for automatic restore-on-launch setup.

