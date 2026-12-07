---
name: tauridoc-testing
description: Test Tauri v2 apps - frontend unit tests with mocked IPC and end-to-end WebDriver tests, locally and in CI. Use whenever writing Vitest or Jest tests that call invoke, listen, emit or window APIs (they fail without window.__TAURI_INTERNALS__), mocking Tauri commands, events, windows, convertFileSrc or shell/sidecar output with @tauri-apps/api/mocks (mockIPC, shouldMockEvents, mockWindows, mockConvertFileSrc, clearMocks), or setting up e2e tests with WebdriverIO and @wdio/tauri-service (embedded driver, tauri-plugin-wdio-webdriver, tauri-plugin-wdio, browser.tauri.mock, macOS support), Selenium, or tauri-driver directly (cargo install tauri-driver, WebKitWebDriver / webkit2gtk-driver on Linux, msedgedriver and msedgedriver-tool on Windows, tauri:options capability). Also covers running WebDriver tests on GitHub Actions with xvfb-run, tauri-action, and hanging tests from an Edge Driver version mismatch.
---

# Tauri v2 testing

Tauri supports three layers of testing: **frontend unit/integration tests** under a mock runtime (no native webview or Rust backend runs; `@tauri-apps/api/mocks` fakes the IPC layer), **end-to-end tests** over the WebDriver protocol against the real built app, and **CI** that runs those on GitHub Actions (or any runner that has the platform's build libraries). Rust-side tests are ordinary `cargo test`.

## Related skills

- tauridoc-ipc — the commands, events and channels you are mocking
- tauridoc-js-api — `@tauri-apps/api/core`, `event`, `webviewWindow` APIs used in tests
- tauridoc-plugins-system — shell plugin `Command.execute()` / sidecars being mocked
- tauridoc-resources — sidecars
- tauridoc-cli — `tauri build --debug --no-bundle` used to produce the test binary
- tauridoc-distribute — CI pipelines and tauri-action for building/releasing
- tauridoc-debugging — when a test reveals a crash you need to step through

## Frontend tests with mocks

Importing any `@tauri-apps/api` module in plain Node/jsdom fails because there is no `window.__TAURI_INTERNALS__`. The mocks module installs a fake:

| Function | Purpose |
| --- | --- |
| `mockIPC(cb, options?)` | Intercept every `invoke`; `cb(cmd, payload)` may return a value or a Promise. `{ shouldMockEvents: true }` (since 2.7.0) also mocks `listen`/`emit` |
| `mockWindows(current, ...others)` | Fake window labels; first is the "current" window. Call before using `@tauri-apps/api/window`. Only fakes presence — mock properties (size etc.) via `mockIPC` |
| `mockConvertFileSrc(osName)` | Make `convertFileSrc` return the `linux` / `macos` / `windows` URL shape |
| `clearMocks()` | Reset mock state; call in `afterEach` when the runner reuses `window` |

Minimal Vitest test ([examples/mocks/clear-mocks.test.ts](examples/mocks/clear-mocks.test.ts)):

```typescript
import { beforeEach, afterEach, expect, test } from 'vitest';
import { mockIPC, clearMocks } from '@tauri-apps/api/mocks';
import { invoke } from '@tauri-apps/api/core';

afterEach(() => {
  clearMocks();
});

test('greet', async () => {
  mockIPC((cmd, args) => {
    if (cmd === 'greet') {
      return `Hello, ${(args as { name: string }).name}!`;
    }
  });

  await expect(invoke('greet', { name: 'tauri' })).resolves.toBe('Hello, tauri!');
});
```

Gotchas:

- jsdom has no WebCrypto; the docs' tests define `window.crypto.getRandomValues` with Node's `randomFillSync` in `beforeAll` (see [examples/mocks/invoke-spy.test.ts](examples/mocks/invoke-spy.test.ts)).
- To assert a command was called, spy on the internals: `vi.spyOn(window.__TAURI_INTERNALS__, "invoke")`.
- Event mocking consumes any event emitted with the `plugin:event` prefix. `emitTo` and `emit_filter` are **not** supported yet.
- Without `shouldMockEvents`, `emit` arrives in your `mockIPC` handler as the `plugin:event|emit` command.
- Shell/sidecar `execute()` / `spawn()`: read `args.message.onEventFn`, grab `window[`_${id}`]` and call it with `Stdout` events and a final `Terminated` event (required to resolve the promise) — [examples/mocks/shell-execute-mock.ts](examples/mocks/shell-execute-mock.ts).
- With `app.withGlobalTauri: true` the module is also at `window.__TAURI__.mocks`.
- Any runner works (Vitest, Jest...). `mockIPC` only fakes IPC in the mock runtime; for e2e mocking use `browser.tauri.mock()` from `@wdio/tauri-service`.

## End-to-end tests with WebDriver

Pick a route:

| Route | Platforms | Notes |
| --- | --- | --- |
| **WebdriverIO + `@wdio/tauri-service`** (recommended) | Windows, Linux, macOS | Default `embedded` driver runs inside your app — no external driver, this is how macOS works. `browser.tauri.execute()`, command mocking, log capture, multiremote |
| Service with `external` provider (`tauri-driver`) | Windows, Linux | Service keeps Edge WebDriver in sync on Windows |
| Service with `crabnebula` provider | all (macOS needs paid API key) | CrabNebula fork of `tauri-driver` |
| `tauri-driver` driven directly (Selenium, WebdriverIO by hand, custom harness, non-Node) | Windows, Linux only | macOS has no WKWebView driver. iOS/Android possible via Appium 2, not streamlined |

### Service route

```shell
npm create wdio@latest ./
```

Choose **Desktop Testing** then **Tauri**. Minimal config: [examples/wdio-tauri-service/wdio.conf.ts](examples/wdio-tauri-service/wdio.conf.ts) (`services: [['tauri', { appBinaryPath, driverProvider: 'embedded' }]]`). App-side plugins:

- `tauri-plugin-wdio-webdriver` — the embedded WebDriver server; required for the `embedded` provider, skip for `external`/`crabnebula`.
- `tauri-plugin-wdio` — backend access: `browser.tauri.execute()`, IPC mocking, log capture.

There is also a **browser mode** that runs the frontend in plain Chrome against the Vite dev server (no binary, driver or plugin) and intercepts `invoke()`. Full plugin setup steps live in the external WebdriverIO docs, not in these references.

### Manual `tauri-driver` route

```shell
cargo install tauri-driver --locked
```

- **Linux**: needs `WebKitWebDriver` (`which WebKitWebDriver`; on Debian-based distros install `webkit2gtk-driver`).
- **Windows**: needs `msedgedriver.exe` matching the installed Edge version on `$PATH` (or pass `--native-driver`). A mismatch makes the suite **hang** while connecting. Fetch a matching one:

  ```powershell
  cargo install --git https://github.com/chippers/msedgedriver-tool
  & "$HOME/.cargo/bin/msedgedriver-tool.exe"
  ```

How the manual setups work: build the app with `tauri build --debug --no-bundle`, spawn `~/.cargo/bin/tauri-driver` (listens on `127.0.0.1:4444`), request a session with the `tauri:options` capability `{ application: <path to binary> }` (Selenium also sets browser name `wry`), and kill `tauri-driver` on exit/SIGINT/SIGTERM. Neither needs changes to the app.

- WebdriverIO: [examples/webdriverio/package.json](examples/webdriverio/package.json), [examples/webdriverio/wdio.conf.js](examples/webdriverio/wdio.conf.js), [examples/webdriverio/test/specs/example.e2e.js](examples/webdriverio/test/specs/example.e2e.js). Run with `npm test` / `yarn test` from `e2e-tests/`.
- Selenium + Mocha + Chai: [examples/selenium/package.json](examples/selenium/package.json), [examples/selenium/test/test.js](examples/selenium/test/test.js).

The finished reference project is https://github.com/tauri-apps/webdriver-example (uses pnpm).

## CI (GitHub Actions)

[examples/ci/webdriver.yml](examples/ci/webdriver.yml) runs on `ubuntu-latest` and `windows-latest`, assuming the app is in `src-tauri` and the WebdriverIO runner in `e2e-tests`. Key points:

- Linux needs `libwebkit2gtk-4.1-dev`, `libayatana-appindicator3-dev` plus `webkit2gtk-driver` and `xvfb`, and runs tests via `xvfb-run yarn test` (fake display, no code changes).
- Windows installs a matching Edge Driver with msedgedriver-tool and appends it to `$env:GITHUB_PATH`; tests run directly.
- `cargo test` runs before WebDriver tests to avoid testing a broken app.
- The `tauri-driver` version is independent of other Tauri versions.
- `tauri-action` exists for GitHub, but any CI works if each platform has the build libraries.

## Reference map

| File | Read when |
| --- | --- |
| [references/develop/tests.md](references/develop/tests.md) | Overview of mock runtime, WebDriver support and CI |
| [references/develop/tests/mocking.md](references/develop/tests/mocking.md) | Mocking `invoke`, spying, shell/sidecar events, `shouldMockEvents`, `mockWindows` |
| [references/reference/javascript/api/namespacemocks.md](references/reference/javascript/api/namespacemocks.md) | Exact signatures and examples for `mockIPC`, `MockIPCOptions`, `mockWindows`, `mockConvertFileSrc`, `clearMocks` (grep `^### ` for each function) |
| [references/develop/tests/webdriver.md](references/develop/tests/webdriver.md) | Choosing an e2e route; `@wdio/tauri-service`, providers, wdio plugins, browser mode |
| [references/develop/tests/webdriver/manual-setup.md](references/develop/tests/webdriver/manual-setup.md) | Installing `tauri-driver`, WebKitWebDriver, msedgedriver |
| [references/develop/tests/webdriver/example/webdriverio.md](references/develop/tests/webdriver/example/webdriverio.md) | Hand-wired WebdriverIO project: package.json, `wdio.conf.js` hooks, spec, expected output |
| [references/develop/tests/webdriver/example/selenium.md](references/develop/tests/webdriver/example/selenium.md) | Selenium + Mocha project with `tauri-driver` |
| [references/develop/tests/webdriver/ci.md](references/develop/tests/webdriver/ci.md) | GitHub Actions workflow for WebDriver tests on Linux and Windows |

## Examples

- [examples/mocks/clear-mocks.test.ts](examples/mocks/clear-mocks.test.ts) — minimal `mockIPC` + `clearMocks` Vitest test
- [examples/mocks/invoke-spy.test.ts](examples/mocks/invoke-spy.test.ts) — WebCrypto polyfill, mocked `add` command, spy on `__TAURI_INTERNALS__.invoke`
- [examples/mocks/events.test.ts](examples/mocks/events.test.ts) — `shouldMockEvents` with `listen`/`emit`
- [examples/mocks/windows.test.ts](examples/mocks/windows.test.ts) — `mockWindows` with `getCurrent`/`getAll`
- [examples/mocks/shell-execute-mock.ts](examples/mocks/shell-execute-mock.ts) — fake `Stdout` / `Terminated` events for shell `execute()`
- [examples/wdio-tauri-service/wdio.conf.ts](examples/wdio-tauri-service/wdio.conf.ts) — minimal `@wdio/tauri-service` config
- [examples/webdriverio/package.json](examples/webdriverio/package.json) — WebdriverIO e2e project deps (fixes a missing quote present in the docs' snippet)
- [examples/webdriverio/wdio.conf.js](examples/webdriverio/wdio.conf.js) — builds the app, spawns and cleans up `tauri-driver` (specs path aligned to `test/specs`, the docs' snippet says `./develop/tests/specs`)
- [examples/webdriverio/test/specs/example.e2e.js](examples/webdriverio/test/specs/example.e2e.js) — sample spec
- [examples/selenium/package.json](examples/selenium/package.json) — Selenium project deps
- [examples/selenium/test/test.js](examples/selenium/test/test.js) — Selenium + Mocha suite driving `tauri-driver`
- [examples/ci/webdriver.yml](examples/ci/webdriver.yml) — GitHub Actions workflow (`.github/workflows/webdriver.yml`)
