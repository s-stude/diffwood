---
name: tauridoc-cli
description: Tauri v2 command line interface (@tauri-apps/cli, cargo tauri / tauri-cli) reference. Use whenever a user runs or asks about tauri init, tauri dev, tauri build, tauri bundle, tauri android init/dev/build/run, tauri ios init/dev/build/run, tauri migrate, tauri info, tauri add / remove (plugins), tauri plugin new/init, tauri icon, tauri signer generate/sign, tauri permission new/add/rm/ls, tauri capability new, tauri completions, tauri inspect wix-upgrade-code, and their flags (--config, --target, --bundles, --features, --debug, --no-bundle, --no-sign, --runner, --host, --open, --apk, --aab, --export-method, --ci). Also covers every Tauri environment variable (CI, TAURI_CLI_PORT, TAURI_SIGNING_PRIVATE_KEY, APPLE_ID, APPLE_API_KEY, APPLE_SIGNING_IDENTITY, TAURI_ENV_PLATFORM, TAURI_ENV_DEBUG, TAURI_DEV_HOST...) and updating or syncing Tauri npm packages and Cargo crates (version mismatch errors).
---

# Tauri v2 CLI, environment variables and dependency updates

The Tauri CLI drives the whole lifecycle: scaffolding (`init`, `android init`, `ios init`, `plugin new`), development (`dev`, `android dev`, `ios dev`), release builds and installers (`build`, `bundle`, `android build`, `ios build`), and project maintenance (`add`/`remove` plugins, `permission`/`capability` files, `icon`, `signer` for updater keys, `info`, `migrate`). Many flags have an environment-variable equivalent; env vars also configure signing/notarization and are passed to frontend hook commands. Keeping the npm packages and Rust crates on matching versions avoids version-mismatch errors.

## Related skills

- **tauridoc-config** - the `tauri.conf.json` keys the CLI reads (`build.devUrl`, `beforeDevCommand`, `bundle.targets`...) and how `--config` merges.
- **tauridoc-setup** - prerequisites and create-tauri-app before the CLI is used.
- **tauridoc-migration** - what `tauri migrate` does when upgrading from v1.
- **tauridoc-security** - what the permissions/capabilities created by `tauri permission` / `tauri capability` mean.
- **tauridoc-plugin-development** - `tauri plugin new/init/android/ios` workflows.
- **tauridoc-resources** - `tauri icon` usage and icon requirements.
- **tauridoc-updater** - `tauri signer generate/sign` keys for the updater.
- **tauridoc-code-signing** / **tauridoc-distribute** - using `APPLE_*`, `TAURI_SIGNING_*` and bundle flags in real release pipelines.
- **tauridoc-debugging** - diagnosing issues; `tauri info` output.

## Install the CLI

```sh
npm install --save-dev @tauri-apps/cli@latest
```

```sh
pnpm add -D @tauri-apps/cli@latest
```

```sh
cargo install tauri-cli --version "^2.0.0" --locked
```

Invocation per package manager: `npm run tauri <cmd>`, `yarn tauri <cmd>`, `pnpm tauri <cmd>`, `deno task tauri <cmd>`, `bun tauri <cmd>`, `cargo tauri <cmd>`.

## Command cheat sheet

| Command | What it does / notable flags |
| --- | --- |
| `init` | Create `src-tauri` in an existing project. `--ci`, `-f/--force`, `-A/--app-name`, `-W/--window-title`, `-D/--frontend-dist`, `-P/--dev-url`, `--before-dev-command`, `--before-build-command` |
| `dev` | Dev mode with Rust hot reload; uses `build.devUrl`, runs `beforeDevCommand`. `-r/--runner`, `-t/--target`, `-f/--features`, `-e/--exit-on-panic`, `-c/--config`, `--release`, `--no-watch`, `--additional-watch-folders`, `--no-dev-server`, `--no-dev-server-wait`, `--port` (default 1430). Args: `tauri dev -- [runnerArgs] -- [appArgs]` |
| `build` | Release build + bundles; runs `beforeBuildCommand` then `beforeBundleCommand`. `-d/--debug`, `-t/--target` (e.g. `universal-apple-darwin`), `-b/--bundles`, `--no-bundle`, `-c/--config`, `--ci`, `--skip-stapling`, `--no-sign`, `--ignore-version-mismatches` |
| `bundle` | Create bundles/installers from an already built app. `-b/--bundles`, `-d/--debug`, `-f/--features` (same as build), `-t/--target`, `-c/--config`, `--skip-stapling`, `--no-sign` |
| `android init` / `ios init` | Generate mobile projects. `--ci`, `--skip-targets-install`, `-c/--config`; iOS: `-r/--reinstall-deps` |
| `android dev` / `ios dev` | Dev on device/emulator `[DEVICE]`. `-o/--open` (Android Studio / Xcode), `--host [<HOST>]`, `--force-ip-prompt`, `--root-certificate-path` (HTTPS dev server), `--release`, `--port` |
| `android build` | APK/AAB. `-t/--target` (`aarch64`, `armv7`, `i686`, `x86_64`), `--apk`, `--aab`, `--split-per-abi`, `-d/--debug`, `-o/--open` |
| `ios build` | IPA. `-t/--target` (`aarch64` default, `aarch64-sim`, `x86_64`), `--build-number`, `--export-method` (`app-store-connect`, `release-testing`, `debugging`), `-o/--open` |
| `android run` / `ios run` | Run production build on a device; `-r/--release`, `-o/--open` |
| `migrate` | Migrate a v1 project to v2 |
| `info` | Environment, Rust, Node.js versions and project config; `--interactive` applies automatic fixes |
| `add <PLUGIN>` / `remove <PLUGIN>` | Add/remove a Tauri plugin; `add` accepts `-t/--tag`, `-r/--rev`, `-b/--branch`, `--no-fmt` |
| `plugin new <NAME>` / `plugin init` | Scaffold a plugin. `--no-api`, `--no-example`, `--android`, `--ios`, `--mobile`, `--ios-framework spm|xcode`, `--github-workflows`, `-a/--author`, `-d/--directory` |
| `plugin android init` / `plugin ios init` | Add mobile projects to an existing plugin (`-o/--out-dir`) |
| `icon [INPUT]` | Generate all platform icons from a square PNG/SVG (default `./app-icon.png`) or a JSON manifest. `-o/--output`, `-p/--png`, `--ios-color` |
| `signer generate` | New updater signing key: `-w/--write-keys`, `-p/--password`, `-f/--force`, `--ci` |
| `signer sign <FILE>` | Sign a file: `-k/--private-key` or `-f/--private-key-path`, `-p/--password`, `--app-version` |
| `permission new/add/rm/ls` | Create permission files (`--allow`, `--deny`, `--format json|toml`), add a permission to a capability, remove (`<plugin-name>:*` for all), list (`-f/--filter`) |
| `capability new` | Create a capability file: `--description`, `--windows`, `--permission`, `--format`, `-o/--out` |
| `completions --shell <SHELL>` | Shell completions for bash, elvish, fish, powershell, zsh; `-o/--output` |
| `inspect wix-upgrade-code` | Print the default MSI upgrade code derived from `productName` |

All commands accept `-v/--verbose` (repeatable), `-h/--help`, `-V/--version`.

## Key facts and gotchas

- **`--config`** takes JSON strings or paths to JSON/JSON5/TOML files, merged in order on top of `tauri.conf.json` (platform-specific files are merged automatically anyway). Use it for build flavors.
- **Flag beats env var** when both are set.
- **Universal macOS build** (`--target universal-apple-darwin`) needs both `aarch64-apple-darwin` and `x86_64-apple-darwin` Rust targets installed.
- **Physical mobile devices**: `devUrl` must use the public network address. With `--host` (or on an iOS device) the CLI sets `TAURI_DEV_HOST`; configure your dev server to listen on it (e.g. `0.0.0.0`). Windows uses the public address by default for `android dev`.
- **First notarization** can take hours; `--skip-stapling` stops `tauri build` from waiting. Re-enable stapling later.
- **`--no-sign`** skips code signing for local/CI builds without certificates.
- **`--ignore-version-mismatches`** only when the mismatch is a false positive; mismatched Tauri packages cause unknown behavior.
- **`CI`** env var puts the CLI into non-interactive mode (same as `--ci`).
- **`signer sign --app-version`** binds the signature to a version (checked by updaters using `requireSignedVersion`); `tauri build` sets it automatically.

### Environment variables (see reference for the full list)

- CLI: `CI`, `TAURI_CLI_CONFIG_DEPTH`, `TAURI_CLI_PORT`, `TAURI_CLI_WATCHER_IGNORE_FILENAME`, `TAURI_CLI_NO_DEV_SERVER_WAIT`, `TAURI_LINUX_AYATANA_APPINDICATOR`, `TAURI_BUNDLER_WIX_FIPS_COMPLIANT`, `TAURI_BUNDLER_TOOLS_GITHUB_MIRROR(_TEMPLATE)`, `TAURI_SKIP_SIDECAR_SIGNATURE_CHECK`, `TAURI_WEBVIEW_AUTOMATION` (Linux), `TAURI_ANDROID_PROJECT_PATH`, `TAURI_IOS_PROJECT_PATH`.
- Updater signing: `TAURI_SIGNING_PRIVATE_KEY` (string or path), `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`. RPM: `TAURI_SIGNING_RPM_KEY`, `TAURI_SIGNING_RPM_KEY_PASSPHRASE`. Windows: `TAURI_WINDOWS_SIGNTOOL_PATH`.
- Apple: `APPLE_CERTIFICATE` (base64 .p12), `APPLE_CERTIFICATE_PASSWORD`, `APPLE_SIGNING_IDENTITY`, notarization via `APPLE_ID` + `APPLE_PASSWORD` + `APPLE_TEAM_ID` or `APPLE_API_KEY` + `APPLE_API_ISSUER` (+ `APPLE_API_KEY_PATH`, required for iOS; `API_PRIVATE_KEYS_DIR`), `APPLE_PROVIDER_SHORT_NAME`, `APPLE_DEVELOPMENT_TEAM` (iOS).
- Set for hook commands (`beforeDevCommand`, `beforeBuildCommand`...): `TAURI_ENV_DEBUG`, `TAURI_ENV_TARGET_TRIPLE`, `TAURI_ENV_ARCH`, `TAURI_ENV_PLATFORM`, `TAURI_ENV_PLATFORM_VERSION`, `TAURI_ENV_FAMILY`.

## Updating dependencies

```sh
npm install @tauri-apps/cli@latest @tauri-apps/api@latest
```

```sh
pnpm update @tauri-apps/cli @tauri-apps/api --latest
```

Then set `tauri` / `tauri-build` versions in `src-tauri/Cargo.toml` and run `cargo update` in `src-tauri` (or `cargo upgrade` from cargo-edit). Rules:

- `@tauri-apps/api` and the `tauri` crate must share the same **minor** version.
- Plugins: keep the npm package and crate on the **exact same** version (e.g. `@tauri-apps/plugin-fs` and `tauri-plugin-fs` both `2.2.1`).

## Reference map

- [references/reference/cli.md](references/reference/cli.md) (~3190 lines) - full `--help` output of every command. Read the section for the command in question rather than the whole file. Each command is a heading (`### \`build\``, `#### \`android dev\``, `##### \`plugin ios init\``) followed by per-package-manager invocations and a `plaintext` help block. Find sections with:

  ```sh
  grep -n '^#' references/reference/cli.md
  ```

  Approx. lines: `init` 87, `dev` 163, `build` 282, `bundle` 416, `android` 533 (init 592, dev 671, build 820, run 938), `ios` 1042 (init 1103, dev 1188, build 1344, run 1467), `migrate` 1573, `info` 1624, `add` 1676, `remove` 1735, `plugin` 1790 (new 1849, init 1960, android 2074, ios 2186), `icon` 2324, `signer` 2417 (sign 2474, generate 2568), `completions` 2623, `permission` 2676 (new 2735, add 2795, rm 2851, ls 2917), `capability` 2973, `inspect` 3089. To find a flag: `grep -n -- '--split-per-abi' references/reference/cli.md`.
- [references/reference/environment-variables.md](references/reference/environment-variables.md) - every env var read by the CLI (signing, notarization, dev server, bundler mirrors) and those set for hook commands. Read when configuring CI or signing.
- [references/develop/updating-dependencies.md](references/develop/updating-dependencies.md) - npm/yarn/pnpm update and outdated commands, Cargo.toml version bump, npm/crate version sync rules. Read for upgrade or version-mismatch questions.

## Examples

- [examples/update-dependencies.sh](examples/update-dependencies.sh) - check and update Tauri npm packages, then `cargo update` in `src-tauri`.
- [examples/Cargo.toml](examples/Cargo.toml) - the `tauri` / `tauri-build` dependency lines to bump when upgrading.
