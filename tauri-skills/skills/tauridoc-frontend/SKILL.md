---
name: tauridoc-frontend
description: Integrating a frontend framework with Tauri v2 - Vite (React, Vue, Svelte, Solid, vanilla TS), Next.js (output export, out dir, assetPrefix, images unoptimized), Nuxt (ssr false, npm run generate, envPrefix TAURI_), Qwik (static adapter), SvelteKit (adapter-static, fallback index.html, export const ssr = false), Leptos and Trunk (Trunk.toml ws_protocol, withGlobalTauri, window.__TAURI__ via wasm-bindgen). Covers tauri.conf.json build keys devUrl, frontendDist, beforeDevCommand, beforeBuildCommand, TAURI_DEV_HOST for iOS devices, strictPort, HMR port 1421, ignoring src-tauri in watchers, TAURI_ENV_PLATFORM / TAURI_ENV_DEBUG build targets. Use whenever someone wires up or debugs a web framework in a Tauri app - blank window, wrong port, assets 404, SSR not supported, EMFILE too many open files, hot reload not working on mobile.
---

# Tauri v2 frontend integration

Tauri is frontend-agnostic and behaves like a static web host: you give it a folder of HTML/CSS/JS (and possibly WASM) and it serves that to the webview. Every framework integration therefore comes down to the same things: produce static output (SSG, SPA or classic MPA - never SSR), point `build.frontendDist` at that output, point `build.devUrl` at the framework dev server on a fixed port, and let the CLI start/build the frontend via `beforeDevCommand` / `beforeBuildCommand`. Mobile dev additionally needs a dev server reachable on your internal IP (`TAURI_DEV_HOST`).

## Related skills

- **tauridoc-setup** - prerequisites, `create-tauri-app`, `tauri init`, running `tauri dev` on desktop and mobile.
- **tauridoc-config** - full reference for `build.*` and `app.withGlobalTauri`.
- **tauridoc-cli** - CLI commands and all `TAURI_*` environment variables.
- **tauridoc-js-api** - `@tauri-apps/api` usage once the frontend is wired up.
- **tauridoc-migration** - updating an older (v1 / 2.0 beta) dev server config, e.g. dropping `internal-ip`.
- **tauridoc-debugging** - devtools and inspecting the webview.

## Configuration checklist

From [references/start/frontend.md](references/start/frontend.md):

- Use SSG, SPA or MPA. Tauri does not support server-based rendering (SSR); talk to your APIs with a normal client-server relationship, no SSR hybrids.
- For mobile development you need a dev server that hosts the frontend on your internal IP.
- Vite is the recommended choice for SPA frameworks (React, Vue, Svelte, Solid) and plain JS/TS. Meta-frameworks (Next.js, Nuxt, SvelteKit, Qwik) need extra config because they default to SSR.
- A framework not listed may work with no extra config - check it against this list.

## Per-framework summary

| Framework | Dev URL | `frontendDist` | Key settings |
| --- | --- | --- | --- |
| Vite | `http://localhost:5173` | `../dist` | `strictPort`, `host: TAURI_DEV_HOST`, HMR ws port 1421, ignore `**/src-tauri/**`, `envPrefix: ['VITE_', 'TAURI_ENV_*']` |
| Next.js | `http://localhost:3000` | `../out` | `output: 'export'`, `images.unoptimized: true`, `assetPrefix` using `TAURI_DEV_HOST` in dev |
| Nuxt | `http://localhost:3000` | `../dist` | `ssr: false`, build with `generate`, `devServer.host: '0'`, `vite.envPrefix: ['VITE_', 'TAURI_']`, `ignore: ['**/src-tauri/**']` |
| Qwik | `http://localhost:5173` | `../dist` | `qwik add static` (SSG adapter) |
| SvelteKit | `http://localhost:5173` | `../build` | `@sveltejs/adapter-static` with `fallback: 'index.html'`, root `+layout.ts` with `ssr = false` |
| Leptos | `http://localhost:1420` | `../dist` | Trunk `serve.port = 1420`, `ws_protocol = "ws"`, `app.withGlobalTauri: true` |
| Trunk | `http://localhost:8080` | `../dist` | `ws_protocol = "ws"`, ignore `./src-tauri`, `app.withGlobalTauri: true` |

`frontendDist` is relative to `src-tauri/`, hence the `../` prefix.

## Vite (recommended)

With `package.json` scripts `"dev": "vite"`, `"build": "tsc && vite build"`, `"tauri": "tauri"`:

```json
{
  "build": {
    "beforeDevCommand": "npm run dev",
    "beforeBuildCommand": "npm run build",
    "devUrl": "http://localhost:5173",
    "frontendDist": "../dist"
  }
}
```

Swap the commands for your package manager (`yarn dev`, `pnpm dev`, `deno task dev` and the matching `build`). The full `vite.config.js` is in [examples/vite/vite.config.js](examples/vite/vite.config.js). Why each option matters:

- `clearScreen: false` keeps Rust errors visible.
- `port` must equal the `devUrl` port; `strictPort: true` fails instead of silently picking another port.
- `host: host || false` and the `hmr` block (ws on port 1421) make the server reachable from physical iOS devices when `TAURI_DEV_HOST` is set.
- `watch.ignored: ['**/src-tauri/**']` stops Vite reloading on Rust changes.
- `build.target` is `chrome105` on Windows (WebView2/Chromium) and `safari13` elsewhere (WebKit); `minify`/`sourcemap` follow `TAURI_ENV_DEBUG`.

## Next.js

Use static export and the `out` directory. `next.config.mjs` ([examples/nextjs/next.config.mjs](examples/nextjs/next.config.mjs)):

```ts
const nextConfig = {
  output: 'export',
  images: {
    unoptimized: true,
  },
  assetPrefix: isProd ? undefined : `http://${internalHost}:3000`,
};
```

`isProd` is `process.env.NODE_ENV === 'production'` and `internalHost` is `process.env.TAURI_DEV_HOST || 'localhost'`. Without `assetPrefix` the dev server cannot resolve assets; without `images.unoptimized` the `Image` component fails under static export. Keep a `"tauri": "tauri"` script in `package.json`.

## Nuxt

Set `ssr: false`, build with the `generate` script (`beforeBuildCommand: "npm run generate"`), `frontendDist: "../dist"`. `ignore: ['**/src-tauri/**']` avoids `[unhandledRejection] EMFILE: too many open files, watch`. `devServer.host: '0'` makes the server discoverable by physical iOS devices. Optionally set `telemetry: false`. Full config: [examples/nuxt/nuxt.config.ts](examples/nuxt/nuxt.config.ts).

## Qwik

```sh
npm create qwik@latest
npm run qwik add static
npm install -D @tauri-apps/cli@latest
npm run tauri init
npm run tauri dev
```

Then set the build block from [examples/qwik/tauri.conf.json](examples/qwik/tauri.conf.json). Note: the Qwik doc snippet is missing a comma after the `devUrl` line; the example has it fixed.

## SvelteKit

1. `npm install --save-dev @sveltejs/adapter-static`
2. `tauri.conf.json`: `frontendDist: "../build"`, `devUrl: "http://localhost:5173"`.
3. `svelte.config.js`: `adapter({ fallback: 'index.html' })` ([examples/sveltekit/svelte.config.js](examples/sveltekit/svelte.config.js)).
4. Disable SSR in `src/routes/+layout.ts` (or `+layout.js`):

```ts
export const ssr = false;
```

SPA mode (no prerendering) is recommended: with SSG prerendering, `load` functions run at build time and have no access to Tauri APIs. Disabling SSR lets you use `window`-dependent APIs (like Tauri's) without client-side checks.

## Leptos and Trunk (Rust/WASM)

Both use Trunk: `beforeDevCommand: "trunk serve"`, `beforeBuildCommand: "trunk build"`, `frontendDist: "../dist"`, plus `"app": { "withGlobalTauri": true }` so Tauri APIs are on `window.__TAURI__` and can be imported through `wasm-bindgen`. In `Trunk.toml` set `[serve] ws_protocol = "ws"` so hot reload works for mobile, and `[watch] ignore = ["./src-tauri"]`. The Leptos guide (Leptos 0.6) serves on port 1420 with `open = false`; the plain Trunk guide uses Trunk's default 8080. On Windows, Trunk needs the MSVC Rust toolchain (see tauridoc-setup).

## Gotchas

- The framework dev server port must match the `devUrl` port; Tauri expects a fixed port, so pin it (`strictPort`).
- Tauri does not natively support SSR; use a proper client-server relationship between your app and your APIs (no SSR hybrids).
- Physical iOS devices need the dev server bound to `TAURI_DEV_HOST`.
- Ignore `src-tauri` in the frontend watcher (Vite `watch.ignored`, Nuxt `ignore` - avoids the EMFILE error, Trunk `[watch] ignore`).

## Reference map

| File | Read it when |
| --- | --- |
| [references/start/frontend.md](references/start/frontend.md) | General configuration checklist (static hosting, no SSR, mobile dev server), list of supported frameworks, unlisted frameworks. |
| [references/start/frontend/vite.md](references/start/frontend/vite.md) | Vite `tauri.conf.json` per package manager and the fully commented `vite.config.js`. |
| [references/start/frontend/nextjs.md](references/start/frontend/nextjs.md) | Next.js static export, `out` dir, `assetPrefix`, `package.json` scripts. |
| [references/start/frontend/nuxt.md](references/start/frontend/nuxt.md) | Nuxt 4 `ssr: false`, `generate`, `nuxt.config.ts` for Tauri. |
| [references/start/frontend/qwik.md](references/start/frontend/qwik.md) | Creating a Qwik app, static adapter, adding the Tauri CLI, `tauri init`, per-package-manager commands. |
| [references/start/frontend/sveltekit.md](references/start/frontend/sveltekit.md) | adapter-static install, `svelte.config.js`, disabling SSR, SPA vs SSG prerendering caveat. |
| [references/start/frontend/leptos.md](references/start/frontend/leptos.md) | Leptos with Trunk on port 1420, `withGlobalTauri`. |
| [references/start/frontend/trunk.md](references/start/frontend/trunk.md) | Generic Trunk (Yew, etc.) config, `ws_protocol`, `withGlobalTauri`. |

## Examples

- [examples/vite/tauri.conf.json](examples/vite/tauri.conf.json) - build block for Vite (npm).
- [examples/vite/vite.config.js](examples/vite/vite.config.js) - complete Tauri-ready Vite config.
- [examples/nextjs/tauri.conf.json](examples/nextjs/tauri.conf.json) - build block for Next.js (`../out`).
- [examples/nextjs/next.config.mjs](examples/nextjs/next.config.mjs) - static export config with `assetPrefix`.
- [examples/nuxt/tauri.conf.json](examples/nuxt/tauri.conf.json) - build block for Nuxt using `generate`.
- [examples/nuxt/nuxt.config.ts](examples/nuxt/nuxt.config.ts) - Nuxt config with `ssr: false` and Tauri-friendly Vite options.
- [examples/qwik/tauri.conf.json](examples/qwik/tauri.conf.json) - build block for Qwik (comma fixed).
- [examples/sveltekit/tauri.conf.json](examples/sveltekit/tauri.conf.json) - build block for SvelteKit (`../build`).
- [examples/sveltekit/svelte.config.js](examples/sveltekit/svelte.config.js) - adapter-static with `index.html` fallback.
- [examples/sveltekit/+layout.ts](examples/sveltekit/+layout.ts) - root layout disabling SSR.
- [examples/leptos/tauri.conf.json](examples/leptos/tauri.conf.json) - Leptos build block with `withGlobalTauri`.
- [examples/leptos/Trunk.toml](examples/leptos/Trunk.toml) - Trunk config for Leptos on port 1420.
- [examples/trunk/tauri.conf.json](examples/trunk/tauri.conf.json) - Trunk build block (port 8080) with `withGlobalTauri`.
- [examples/trunk/Trunk.toml](examples/trunk/Trunk.toml) - minimal Trunk config for Tauri.
