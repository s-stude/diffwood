# Command Line Interface

Source: https://v2.tauri.app/reference/cli/

The Tauri command line interface (CLI) is the way to interact with Tauri throughout the development lifecycle.

You can add the Tauri CLI to your current project using your package manager of choice:

**npm**

```sh
npm install --save-dev @tauri-apps/cli@latest
```

**yarn**

```sh
yarn add -D @tauri-apps/cli@latest
```

**pnpm**

```sh
pnpm add -D @tauri-apps/cli@latest
```

**deno**

```sh
deno add -D npm:@tauri-apps/cli@latest
```

**cargo**

```sh
cargo install tauri-cli --version "^2.0.0" --locked
```

> **Developing a Plugin**
> 
> For CLI commands related to developing plugins visit the [Develop a Tauri Plugin guide](https://v2.tauri.app/develop/plugins/).

## List of Commands

| Command | Description |
| --- | --- |
| [`init`](https://v2.tauri.app/reference/cli/#init) | Initialize a Tauri project in an existing directory |
| [`dev`](https://v2.tauri.app/reference/cli/#dev) | Run your app in development mode |
| [`build`](https://v2.tauri.app/reference/cli/#build) | Build your app in release mode and generate bundles and installers |
| [`bundle`](https://v2.tauri.app/reference/cli/#bundle) | Generate bundles and installers for your app (already built by `tauri build`) |
| [`android`](https://v2.tauri.app/reference/cli/#android) | Android commands |
| [`android init`](https://v2.tauri.app/reference/cli/#android-init) | Initialize Android target in the project |
| [`android dev`](https://v2.tauri.app/reference/cli/#android-dev) | Run your app in development mode on Android |
| [`android build`](https://v2.tauri.app/reference/cli/#android-build) | Build your app in release mode for Android and generate APKs and AABs |
| [`android run`](https://v2.tauri.app/reference/cli/#android-run) | Run your app in production mode on Android |
| [`ios`](https://v2.tauri.app/reference/cli/#ios) | iOS commands |
| [`ios init`](https://v2.tauri.app/reference/cli/#ios-init) | Initialize iOS target in the project |
| [`ios dev`](https://v2.tauri.app/reference/cli/#ios-dev) | Run your app in development mode on iOS |
| [`ios build`](https://v2.tauri.app/reference/cli/#ios-build) | Build your app in release mode for iOS and generate IPAs |
| [`ios run`](https://v2.tauri.app/reference/cli/#ios-run) | Run your app in production mode on iOS |
| [`migrate`](https://v2.tauri.app/reference/cli/#migrate) | Migrate from v1 to v2 |
| [`info`](https://v2.tauri.app/reference/cli/#info) | Show a concise list of information about the environment, Rust, Node.js and their versions as well as a few relevant project configurations |
| [`add`](https://v2.tauri.app/reference/cli/#add) | Add a tauri plugin to the project |
| [`remove`](https://v2.tauri.app/reference/cli/#remove) | Remove a tauri plugin from the project |
| [`plugin`](https://v2.tauri.app/reference/cli/#plugin) | Manage or create Tauri plugins |
| [`plugin new`](https://v2.tauri.app/reference/cli/#plugin-new) | Initializes a new Tauri plugin project |
| [`plugin init`](https://v2.tauri.app/reference/cli/#plugin-init) | Initialize a Tauri plugin project on an existing directory |
| [`plugin android`](https://v2.tauri.app/reference/cli/#plugin-android) | Manage the Android project for a Tauri plugin |
| [`plugin ios`](https://v2.tauri.app/reference/cli/#plugin-ios) | Manage the iOS project for a Tauri plugin |
| [`plugin android init`](https://v2.tauri.app/reference/cli/#plugin-android-init) | Initializes the Android project for an existing Tauri plugin |
| [`plugin ios init`](https://v2.tauri.app/reference/cli/#plugin-ios-init) | Initializes the iOS project for an existing Tauri plugin |
| [`icon`](https://v2.tauri.app/reference/cli/#icon) | Generate various icons for all major platforms |
| [`signer`](https://v2.tauri.app/reference/cli/#signer) | Generate signing keys for Tauri updater or sign files |
| [`signer sign`](https://v2.tauri.app/reference/cli/#signer-sign) | Sign a file |
| [`signer generate`](https://v2.tauri.app/reference/cli/#signer-generate) | Generate a new signing key to sign files |
| [`completions`](https://v2.tauri.app/reference/cli/#completions) | Generate Tauri CLI shell completions for Bash, Zsh, PowerShell or Fish |
| [`permission`](https://v2.tauri.app/reference/cli/#permission) | Manage or create permissions for your app or plugin |
| [`permission new`](https://v2.tauri.app/reference/cli/#permission-new) | Create a new permission file |
| [`permission add`](https://v2.tauri.app/reference/cli/#permission-add) | Add a permission to capabilities |
| [`permission rm`](https://v2.tauri.app/reference/cli/#permission-rm) | Remove a permission file, and its reference from any capability |
| [`permission ls`](https://v2.tauri.app/reference/cli/#permission-ls) | List permissions available to your application |
| [`capability`](https://v2.tauri.app/reference/cli/#capability) | Manage or create capabilities for your app |
| [`capability new`](https://v2.tauri.app/reference/cli/#capability-new) | Create a new permission file |
| [`inspect`](https://v2.tauri.app/reference/cli/#inspect) | Inspect values used by Tauri |
| [`inspect wix-upgrade-code`](https://v2.tauri.app/reference/cli/#inspect-wix-upgrade-code) | Print the default Upgrade Code used by MSI installer derived from productName |

### `init`

**npm**

```sh
npm run tauri init
```

**yarn**

```sh
yarn tauri init
```

**pnpm**

```sh
pnpm tauri init
```

**deno**

```sh
deno task tauri init
```

**bun**

```sh
bun tauri init
```

**cargo**

```sh
cargo tauri init
```

```plaintext
Initialize a Tauri project in an existing directory


Usage: pnpm-native run build init [OPTIONS]


Options:
      --ci
          Skip prompting for values [env: CI=true]
  -v, --verbose...
          Enables verbose logging
  -f, --force
          Force init to overwrite the src-tauri folder
  -l, --log
          Enables logging
  -d, --directory <DIRECTORY>
          Set target directory for init [default: /opt/build/repo/packages/cli-generator]
  -t, --tauri-path <TAURI_PATH>
          Path of the Tauri project to use (relative to the cwd)
  -A, --app-name <APP_NAME>
          Name of your Tauri application
  -W, --window-title <WINDOW_TITLE>
          Window title of your Tauri application
  -D, --frontend-dist <FRONTEND_DIST>
          Web assets location, relative to <project-dir>/src-tauri
  -P, --dev-url <DEV_URL>
          Url of your dev server
      --before-dev-command <BEFORE_DEV_COMMAND>
          A shell command to run before `tauri dev` kicks in
      --before-build-command <BEFORE_BUILD_COMMAND>
          A shell command to run before `tauri build` kicks in
  -h, --help
          Print help
  -V, --version
          Print version
```

### `dev`

**npm**

```sh
npm run tauri dev
```

**yarn**

```sh
yarn tauri dev
```

**pnpm**

```sh
pnpm tauri dev
```

**deno**

```sh
deno task tauri dev
```

**bun**

```sh
bun tauri dev
```

**cargo**

```sh
cargo tauri dev
```

```plaintext
Run your app in development mode with hot-reloading for the Rust code. It makes use of the `build.devUrl` property from your `tauri.conf.json` file. It also runs your `build.beforeDevCommand` which usually starts your frontend devServer.


Usage: pnpm-native run build dev [OPTIONS] [ARGS]...


Arguments:
  [ARGS]...
          Command line arguments passed to the runner. Use `--` to explicitly mark the start of the arguments. Arguments after a second `--` are passed to the application e.g. `tauri dev -- [runnerArgs] -- [appArgs]`


Options:
  -r, --runner <RUNNER>
          Binary to use to run the application


  -v, --verbose...
          Enables verbose logging


  -t, --target <TARGET>
          Target triple to build against


  -f, --features [<FEATURES>...]
          List of cargo features to activate


  -e, --exit-on-panic
          Exit on panic


  -c, --config <CONFIG>
          JSON strings or paths to JSON, JSON5 or TOML files to merge with the default configuration file


          Configurations are merged in the order they are provided, which means a particular value overwrites previous values when a config key-value pair conflicts.


          Note that a platform-specific file is looked up and merged with the default file by default (tauri.macos.conf.json, tauri.linux.conf.json, tauri.windows.conf.json, tauri.android.conf.json and tauri.ios.conf.json) but you can use this for more specific use cases such as different build flavors.


      --release
          Run the code in release mode


      --no-dev-server-wait
          Skip waiting for the frontend dev server to start before building the tauri application


          [env: TAURI_CLI_NO_DEV_SERVER_WAIT=]


      --no-watch
          Disable the file watcher


      --additional-watch-folders <ADDITIONAL_WATCH_FOLDERS>
          Additional paths to watch for changes


      --no-dev-server
          Disable the built-in dev server for static files


      --port <PORT>
          Specify port for the built-in dev server for static files. Defaults to 1430


          [env: TAURI_CLI_PORT=]


  -h, --help
          Print help (see a summary with '-h')


  -V, --version
          Print version
```

### `build`

**npm**

```sh
npm run tauri build
```

**yarn**

```sh
yarn tauri build
```

**pnpm**

```sh
pnpm tauri build
```

**deno**

```sh
deno task tauri build
```

**bun**

```sh
bun tauri build
```

**cargo**

```sh
cargo tauri build
```

```plaintext
Build your app in release mode and generate bundles and installers. It makes use of the `build.frontendDist` property from your `tauri.conf.json` file. It also runs your `build.beforeBuildCommand` which usually builds your frontend into `build.frontendDist`. This will also run `build.beforeBundleCommand` before generating the bundles and installers of your app.


Usage: pnpm-native run build build [OPTIONS] [ARGS]...


Arguments:
  [ARGS]...
          Command line arguments passed to the runner. Use `--` to explicitly mark the start of the arguments


Options:
  -r, --runner <RUNNER>
          Binary to use to build the application, defaults to `cargo`


  -v, --verbose...
          Enables verbose logging


  -d, --debug
          Builds with the debug flag


  -t, --target <TARGET>
          Target triple to build against.


          It must be one of the values outputted by `$rustc --print target-list` or `universal-apple-darwin` for an universal macOS application.


          Note that compiling an universal macOS application requires both `aarch64-apple-darwin` and `x86_64-apple-darwin` targets to be installed.


  -f, --features [<FEATURES>...]
          Space or comma separated list of features to activate


  -b, --bundles [<BUNDLES>...]
          Space or comma separated list of bundles to package


          [possible values: deb, rpm, appimage]


      --no-bundle
          Skip the bundling step even if `bundle > active` is `true` in tauri config


  -c, --config <CONFIG>
          JSON strings or paths to JSON, JSON5 or TOML files to merge with the default configuration file


          Configurations are merged in the order they are provided, which means a particular value overwrites previous values when a config key-value pair conflicts.


          Note that a platform-specific file is looked up and merged with the default file by default (tauri.macos.conf.json, tauri.linux.conf.json, tauri.windows.conf.json, tauri.android.conf.json and tauri.ios.conf.json) but you can use this for more specific use cases such as different build flavors.


      --ci
          Skip prompting for values


          [env: CI=true]


      --skip-stapling
          Whether to wait for notarization to finish and `staple` the ticket onto the app.


          Gatekeeper will look for stapled tickets to tell whether your app was notarized without reaching out to Apple's servers which is helpful in offline environments.


          Enabling this option will also result in `tauri build` not waiting for notarization to finish which is helpful for the very first time your app is notarized as this can take multiple hours. On subsequent runs, it's recommended to disable this setting again.


      --ignore-version-mismatches
          Do not error out if a version mismatch is detected on a Tauri package.


          Only use this when you are sure the mismatch is incorrectly detected as version mismatched Tauri packages can lead to unknown behavior.


      --no-sign
          Skip code signing when bundling the app


  -h, --help
          Print help (see a summary with '-h')


  -V, --version
          Print version
```

### `bundle`

**npm**

```sh
npm run tauri bundle
```

**yarn**

```sh
yarn tauri bundle
```

**pnpm**

```sh
pnpm tauri bundle
```

**deno**

```sh
deno task tauri bundle
```

**bun**

```sh
bun tauri bundle
```

**cargo**

```sh
cargo tauri bundle
```

```plaintext
Generate bundles and installers for your app (already built by `tauri build`). This run `build.beforeBundleCommand` before generating the bundles and installers of your app.


Usage: pnpm-native run build bundle [OPTIONS]


Options:
  -d, --debug
          Builds with the debug flag


  -v, --verbose...
          Enables verbose logging


  -b, --bundles [<BUNDLES>...]
          Space or comma separated list of bundles to package


          [possible values: deb, rpm, appimage]


  -c, --config <CONFIG>
          JSON strings or paths to JSON, JSON5 or TOML files to merge with the default configuration file


          Configurations are merged in the order they are provided, which means a particular value overwrites previous values when a config key-value pair conflicts.


          Note that a platform-specific file is looked up and merged with the default file by default (tauri.macos.conf.json, tauri.linux.conf.json, tauri.windows.conf.json, tauri.android.conf.json and tauri.ios.conf.json) but you can use this for more specific use cases such as different build flavors.


  -f, --features [<FEATURES>...]
          Space or comma separated list of features, should be the same features passed to `tauri build` if any


  -t, --target <TARGET>
          Target triple to build against.


          It must be one of the values outputted by `$rustc --print target-list` or `universal-apple-darwin` for an universal macOS application.


          Note that compiling an universal macOS application requires both `aarch64-apple-darwin` and `x86_64-apple-darwin` targets to be installed.


      --ci
          Skip prompting for values


          [env: CI=true]


      --skip-stapling
          Whether to wait for notarization to finish and `staple` the ticket onto the app.


          Gatekeeper will look for stapled tickets to tell whether your app was notarized without reaching out to Apple's servers which is helpful in offline environments.


          Enabling this option will also result in `tauri build` not waiting for notarization to finish which is helpful for the very first time your app is notarized as this can take multiple hours. On subsequent runs, it's recommended to disable this setting again.


      --no-sign
          Skip code signing during the build or bundling process.


          Useful for local development and CI environments where signing certificates or environment variables are not available or not needed.


  -h, --help
          Print help (see a summary with '-h')


  -V, --version
          Print version
```

### `android`

**npm**

```sh
npm run tauri android
```

**yarn**

```sh
yarn tauri android
```

**pnpm**

```sh
pnpm tauri android
```

**deno**

```sh
deno task tauri android
```

**bun**

```sh
bun tauri android
```

**cargo**

```sh
cargo tauri android
```

```plaintext
Android commands


Usage: pnpm-native run build android [OPTIONS] <COMMAND>


Commands:
  init   Initialize Android target in the project
  dev    Run your app in development mode on Android
  build  Build your app in release mode for Android and generate APKs and AABs
  run    Run your app in production mode on Android
  help   Print this message or the help of the given subcommand(s)


Options:
  -v, --verbose...  Enables verbose logging
  -h, --help        Print help
  -V, --version     Print version
```

#### `android init`

**npm**

```sh
npm run tauri android init
```

**yarn**

```sh
yarn tauri android init
```

**pnpm**

```sh
pnpm tauri android init
```

**deno**

```sh
deno task tauri android init
```

**bun**

```sh
bun tauri android init
```

**cargo**

```sh
cargo tauri android init
```

```plaintext
Initialize Android target in the project


Usage: pnpm-native run build android init [OPTIONS]


Options:
      --ci
          Skip prompting for values


          [env: CI=true]


  -v, --verbose...
          Enables verbose logging


      --skip-targets-install
          Skips installing rust toolchains via rustup


  -c, --config <CONFIG>
          JSON strings or paths to JSON, JSON5 or TOML files to merge with the default configuration file


          Configurations are merged in the order they are provided, which means a particular value overwrites previous values when a config key-value pair conflicts.


          Note that a platform-specific file is looked up and merged with the default file by default (tauri.macos.conf.json, tauri.linux.conf.json, tauri.windows.conf.json, tauri.android.conf.json and tauri.ios.conf.json) but you can use this for more specific use cases such as different build flavors.


  -h, --help
          Print help (see a summary with '-h')


  -V, --version
          Print version
```

#### `android dev`

**npm**

```sh
npm run tauri android dev
```

**yarn**

```sh
yarn tauri android dev
```

**pnpm**

```sh
pnpm tauri android dev
```

**deno**

```sh
deno task tauri android dev
```

**bun**

```sh
bun tauri android dev
```

**cargo**

```sh
cargo tauri android dev
```

```plaintext
Run your app in development mode on Android with hot-reloading for the Rust code. It makes use of the `build.devUrl` property from your `tauri.conf.json` file. It also runs your `build.beforeDevCommand` which usually starts your frontend devServer.


Usage: pnpm-native run build android dev [OPTIONS] [DEVICE] [-- <ARGS>...]


Arguments:
  [DEVICE]
          Runs on the given device name


  [ARGS]...
          Command line arguments passed to the runner. Use `--` to explicitly mark the start of the arguments. e.g. `tauri android dev -- [runnerArgs]`


Options:
  -f, --features [<FEATURES>...]
          List of cargo features to activate


  -v, --verbose...
          Enables verbose logging


  -e, --exit-on-panic
          Exit on panic


  -c, --config <CONFIG>
          JSON strings or paths to JSON, JSON5 or TOML files to merge with the default configuration file


          Configurations are merged in the order they are provided, which means a particular value overwrites previous values when a config key-value pair conflicts.


          Note that a platform-specific file is looked up and merged with the default file by default (tauri.macos.conf.json, tauri.linux.conf.json, tauri.windows.conf.json, tauri.android.conf.json and tauri.ios.conf.json) but you can use this for more specific use cases such as different build flavors.


      --release
          Run the code in release mode


      --no-dev-server-wait
          Skip waiting for the frontend dev server to start before building the tauri application


          [env: TAURI_CLI_NO_DEV_SERVER_WAIT=]


      --no-watch
          Disable the file watcher


      --additional-watch-folders <ADDITIONAL_WATCH_FOLDERS>
          Additional paths to watch for changes


  -o, --open
          Open Android Studio instead of trying to run on a connected device


      --force-ip-prompt
          Force prompting for an IP to use to connect to the dev server on mobile


      --host [<HOST>]
          Use the public network address for the development server. If an actual address it provided, it is used instead of prompting to pick one.


          On Windows we use the public network address by default.


          This option is particularly useful along the `--open` flag when you intend on running on a physical device.


          This replaces the devUrl configuration value to match the public network address host, it is your responsibility to set up your development server to listen on this address by using 0.0.0.0 as host for instance.


          When this is set or when running on an iOS device the CLI sets the `TAURI_DEV_HOST` environment variable so you can check this on your framework's configuration to expose the development server on the public network address.


          [default: <none>]


      --no-dev-server
          Disable the built-in dev server for static files


      --port <PORT>
          Specify port for the built-in dev server for static files. Defaults to 1430


          [env: TAURI_CLI_PORT=]


      --root-certificate-path <ROOT_CERTIFICATE_PATH>
          Path to the certificate file used by your dev server. Required for mobile dev when using HTTPS


          [env: TAURI_DEV_ROOT_CERTIFICATE_PATH=]


  -h, --help
          Print help (see a summary with '-h')


  -V, --version
          Print version
```

#### `android build`

**npm**

```sh
npm run tauri android build
```

**yarn**

```sh
yarn tauri android build
```

**pnpm**

```sh
pnpm tauri android build
```

**deno**

```sh
deno task tauri android build
```

**bun**

```sh
bun tauri android build
```

**cargo**

```sh
cargo tauri android build
```

```plaintext
Build your app in release mode for Android and generate APKs and AABs. It makes use of the `build.frontendDist` property from your `tauri.conf.json` file. It also runs your `build.beforeBuildCommand` which usually builds your frontend into `build.frontendDist`.


Usage: pnpm-native run build android build [OPTIONS] [-- <ARGS>...]


Arguments:
  [ARGS]...
          Command line arguments passed to the runner. Use `--` to explicitly mark the start of the arguments. e.g. `tauri android build -- [runnerArgs]`


Options:
  -d, --debug
          Builds with the debug flag


  -v, --verbose...
          Enables verbose logging


  -t, --target [<TARGETS>...]
          Which targets to build (all by default)


          [possible values: aarch64, armv7, i686, x86_64]


  -f, --features [<FEATURES>...]
          List of cargo features to activate


  -c, --config <CONFIG>
          JSON strings or paths to JSON, JSON5 or TOML files to merge with the default configuration file


          Configurations are merged in the order they are provided, which means a particular value overwrites previous values when a config key-value pair conflicts.


          Note that a platform-specific file is looked up and merged with the default file by default (tauri.macos.conf.json, tauri.linux.conf.json, tauri.windows.conf.json, tauri.android.conf.json and tauri.ios.conf.json) but you can use this for more specific use cases such as different build flavors.


      --split-per-abi
          Whether to split the APKs and AABs per ABIs


      --apk
          Build APKs


      --aab
          Build AABs


  -o, --open
          Open Android Studio


      --ci
          Skip prompting for values


          [env: CI=true]


      --ignore-version-mismatches
          Do not error out if a version mismatch is detected on a Tauri package.


          Only use this when you are sure the mismatch is incorrectly detected as version mismatched Tauri packages can lead to unknown behavior.


  -h, --help
          Print help (see a summary with '-h')


  -V, --version
          Print version
```

#### `android run`

**npm**

```sh
npm run tauri android run
```

**yarn**

```sh
yarn tauri android run
```

**pnpm**

```sh
pnpm tauri android run
```

**deno**

```sh
deno task tauri android run
```

**bun**

```sh
bun tauri android run
```

**cargo**

```sh
cargo tauri android run
```

```plaintext
Run your app in production mode on Android. It makes use of the `build.frontendDist` property from your `tauri.conf.json` file. It also runs your `build.beforeBuildCommand` which usually builds your frontend into `build.frontendDist`.


Usage: pnpm-native run build android run [OPTIONS] [DEVICE] [-- <ARGS>...]


Arguments:
  [DEVICE]
          Runs on the given device name


  [ARGS]...
          Command line arguments passed to the runner. Use `--` to explicitly mark the start of the arguments. e.g. `tauri android build -- [runnerArgs]`


Options:
  -r, --release
          Run the app in release mode


  -v, --verbose...
          Enables verbose logging


  -f, --features [<FEATURES>...]
          List of cargo features to activate


  -c, --config <CONFIG>
          JSON strings or paths to JSON, JSON5 or TOML files to merge with the default configuration file


          Configurations are merged in the order they are provided, which means a particular value overwrites previous values when a config key-value pair conflicts.


          Note that a platform-specific file is looked up and merged with the default file by default (tauri.macos.conf.json, tauri.linux.conf.json, tauri.windows.conf.json, tauri.android.conf.json and tauri.ios.conf.json) but you can use this for more specific use cases such as different build flavors.


      --no-watch
          Disable the file watcher


      --additional-watch-folders <ADDITIONAL_WATCH_FOLDERS>
          Additional paths to watch for changes


  -o, --open
          Open Android Studio


      --ignore-version-mismatches
          Do not error out if a version mismatch is detected on a Tauri package.


          Only use this when you are sure the mismatch is incorrectly detected as version mismatched Tauri packages can lead to unknown behavior.


  -h, --help
          Print help (see a summary with '-h')


  -V, --version
          Print version
```

### `ios`

_All iOS commands are only available on macOS hosts._

**npm**

```sh
npm run tauri ios
```

**yarn**

```sh
yarn tauri ios
```

**pnpm**

```sh
pnpm tauri ios
```

**deno**

```sh
deno task tauri ios
```

**bun**

```sh
bun tauri ios
```

**cargo**

```sh
cargo tauri ios
```

```plaintext
iOS commands


Usage: tauri ios [OPTIONS] <COMMAND>


Commands:
  init   Initialize iOS target in the project
  dev    Run your app in development mode on iOS
  build  Build your app in release mode for iOS and generate IPAs
  run    Run your app in production mode on iOS
  help   Print this message or the help of the given subcommand(s)


Options:
  -v, --verbose...  Enables verbose logging
  -h, --help        Print help
  -V, --version     Print version
```

#### `ios init`

_All iOS commands are only available on macOS hosts._

**npm**

```sh
npm run tauri ios init
```

**yarn**

```sh
yarn tauri ios init
```

**pnpm**

```sh
pnpm tauri ios init
```

**deno**

```sh
deno task tauri ios init
```

**bun**

```sh
bun tauri ios init
```

**cargo**

```sh
cargo tauri ios init
```

```plaintext
Initialize iOS target in the project


Usage: tauri ios init [OPTIONS]


Options:
      --ci
          Skip prompting for values


          [env: CI=]


  -v, --verbose...
          Enables verbose logging


  -r, --reinstall-deps
          Reinstall dependencies


      --skip-targets-install
          Skips installing rust toolchains via rustup


  -c, --config <CONFIG>
          JSON strings or paths to JSON, JSON5 or TOML files to merge with the default configuration file


          Configurations are merged in the order they are provided, which means a particular value overwrites previous values when a config key-value pair conflicts.


          Note that a platform-specific file is looked up and merged with the default file by default (tauri.macos.conf.json, tauri.linux.conf.json, tauri.windows.conf.json, tauri.android.conf.json and tauri.ios.conf.json) but you can use this for more specific use cases such as different build flavors.


  -h, --help
          Print help (see a summary with '-h')


  -V, --version
          Print version
```

#### `ios dev`

_All iOS commands are only available on macOS hosts._

**npm**

```sh
npm run tauri ios dev
```

**yarn**

```sh
yarn tauri ios dev
```

**pnpm**

```sh
pnpm tauri ios dev
```

**deno**

```sh
deno task tauri ios dev
```

**bun**

```sh
bun tauri ios dev
```

**cargo**

```sh
cargo tauri ios dev
```

```plaintext
Run your app in development mode on iOS with hot-reloading for the Rust code.
It makes use of the `build.devUrl` property from your `tauri.conf.json` file.
It also runs your `build.beforeDevCommand` which usually starts your frontend devServer.


When connected to a physical iOS device, the public network address must be used instead of `localhost`
for the devUrl property. Tauri makes that change automatically, but your dev server might need
a different configuration to listen on the public address. You can check the `TAURI_DEV_HOST`
environment variable to determine whether the public network should be used or not.


Usage: tauri ios dev [OPTIONS] [DEVICE] [-- <ARGS>...]


Arguments:
  [DEVICE]
          Runs on the given device name


  [ARGS]...
          Command line arguments passed to the runner. Use `--` to explicitly mark the start of the arguments. e.g. `tauri ios dev -- [runnerArgs]`


Options:
  -f, --features [<FEATURES>...]
          List of cargo features to activate


  -v, --verbose...
          Enables verbose logging


  -e, --exit-on-panic
          Exit on panic


  -c, --config <CONFIG>
          JSON strings or paths to JSON, JSON5 or TOML files to merge with the default configuration file


          Configurations are merged in the order they are provided, which means a particular value overwrites previous values when a config key-value pair conflicts.


          Note that a platform-specific file is looked up and merged with the default file by default (tauri.macos.conf.json, tauri.linux.conf.json, tauri.windows.conf.json, tauri.android.conf.json and tauri.ios.conf.json) but you can use this for more specific use cases such as different build flavors.


      --release
          Run the code in release mode


      --no-dev-server-wait
          Skip waiting for the frontend dev server to start before building the tauri application


          [env: TAURI_CLI_NO_DEV_SERVER_WAIT=]


      --no-watch
          Disable the file watcher


      --additional-watch-folders <ADDITIONAL_WATCH_FOLDERS>
          Additional paths to watch for changes


  -o, --open
          Open Xcode instead of trying to run on a connected device


      --force-ip-prompt
          Force prompting for an IP to use to connect to the dev server on mobile


      --host [<HOST>]
          Use the public network address for the development server. If an actual address it provided, it is used instead of prompting to pick one.


          This option is particularly useful along the `--open` flag when you intend on running on a physical device.


          This replaces the devUrl configuration value to match the public network address host, it is your responsibility to set up your development server to listen on this address by using 0.0.0.0 as host for instance.


          When this is set or when running on an iOS device the CLI sets the `TAURI_DEV_HOST` environment variable so you can check this on your framework's configuration to expose the development server on the public network address.


          [default: <none>]


      --no-dev-server
          Disable the built-in dev server for static files


      --port <PORT>
          Specify port for the built-in dev server for static files. Defaults to 1430


          [env: TAURI_CLI_PORT=]


      --root-certificate-path <ROOT_CERTIFICATE_PATH>
          Path to the certificate file used by your dev server. Required for mobile dev when using HTTPS


          [env: TAURI_DEV_ROOT_CERTIFICATE_PATH=]


  -h, --help
          Print help (see a summary with '-h')


  -V, --version
          Print version
```

#### `ios build`

_All iOS commands are only available on macOS hosts._

**npm**

```sh
npm run tauri ios build
```

**yarn**

```sh
yarn tauri ios build
```

**pnpm**

```sh
pnpm tauri ios build
```

**deno**

```sh
deno task tauri ios build
```

**bun**

```sh
bun tauri ios build
```

**cargo**

```sh
cargo tauri ios build
```

```plaintext
Build your app in release mode for iOS and generate IPAs. It makes use of the `build.frontendDist` property from your `tauri.conf.json` file. It also runs your `build.beforeBuildCommand` which usually builds your frontend into `build.frontendDist`.


Usage: tauri ios build [OPTIONS] [-- <ARGS>...]


Arguments:
  [ARGS]...
          Command line arguments passed to the runner. Use `--` to explicitly mark the start of the arguments. e.g. `tauri ios build -- [runnerArgs]`


Options:
  -d, --debug
          Builds with the debug flag


  -v, --verbose...
          Enables verbose logging


  -t, --target [<TARGETS>...]
          Which targets to build


          [default: aarch64]
          [possible values: aarch64, aarch64-sim, x86_64]


  -f, --features [<FEATURES>...]
          List of cargo features to activate


  -c, --config <CONFIG>
          JSON strings or paths to JSON, JSON5 or TOML files to merge with the default configuration file


          Configurations are merged in the order they are provided, which means a particular value overwrites previous values when a config key-value pair conflicts.


          Note that a platform-specific file is looked up and merged with the default file by default (tauri.macos.conf.json, tauri.linux.conf.json, tauri.windows.conf.json, tauri.android.conf.json and tauri.ios.conf.json) but you can use this for more specific use cases such as different build flavors.


      --build-number <BUILD_NUMBER>
          Build number to append to the app version


  -o, --open
          Open Xcode


      --ci
          Skip prompting for values


          [env: CI=]


      --export-method <EXPORT_METHOD>
          Describes how Xcode should export the archive.


          Use this to create a package ready for the App Store (app-store-connect option) or TestFlight (release-testing option).


          [possible values: app-store-connect, release-testing, debugging]


      --ignore-version-mismatches
          Do not error out if a version mismatch is detected on a Tauri package.


          Only use this when you are sure the mismatch is incorrectly detected as version mismatched Tauri packages can lead to unknown behavior.


  -h, --help
          Print help (see a summary with '-h')


  -V, --version
          Print version
```

#### `ios run`

_All iOS commands are only available on macOS hosts._

**npm**

```sh
npm run tauri ios run
```

**yarn**

```sh
yarn tauri ios run
```

**pnpm**

```sh
pnpm tauri ios run
```

**deno**

```sh
deno task tauri ios run
```

**bun**

```sh
bun tauri ios run
```

**cargo**

```sh
cargo tauri ios run
```

```plaintext
Run your app in production mode on iOS. It makes use of the `build.frontendDist` property from your `tauri.conf.json` file. It also runs your `build.beforeBuildCommand` which usually builds your frontend into `build.frontendDist`.


Usage: tauri ios run [OPTIONS] [DEVICE] [-- <ARGS>...]


Arguments:
  [DEVICE]
          Runs on the given device name


  [ARGS]...
          Command line arguments passed to the runner. Use `--` to explicitly mark the start of the arguments. e.g. `tauri android build -- [runnerArgs]`


Options:
  -r, --release
          Run the app in release mode


  -v, --verbose...
          Enables verbose logging


  -f, --features [<FEATURES>...]
          List of cargo features to activate


  -c, --config <CONFIG>
          JSON strings or paths to JSON, JSON5 or TOML files to merge with the default configuration file


          Configurations are merged in the order they are provided, which means a particular value overwrites previous values when a config key-value pair conflicts.


          Note that a platform-specific file is looked up and merged with the default file by default (tauri.macos.conf.json, tauri.linux.conf.json, tauri.windows.conf.json, tauri.android.conf.json and tauri.ios.conf.json) but you can use this for more specific use cases such as different build flavors.


      --no-watch
          Disable the file watcher


      --additional-watch-folders <ADDITIONAL_WATCH_FOLDERS>
          Additional paths to watch for changes


  -o, --open
          Open Xcode


      --ignore-version-mismatches
          Do not error out if a version mismatch is detected on a Tauri package.


          Only use this when you are sure the mismatch is incorrectly detected as version mismatched Tauri packages can lead to unknown behavior.


  -h, --help
          Print help (see a summary with '-h')


  -V, --version
          Print version
```

### `migrate`

**npm**

```sh
npm run tauri migrate
```

**yarn**

```sh
yarn tauri migrate
```

**pnpm**

```sh
pnpm tauri migrate
```

**deno**

```sh
deno task tauri migrate
```

**bun**

```sh
bun tauri migrate
```

**cargo**

```sh
cargo tauri migrate
```

```plaintext
Migrate from v1 to v2


Usage: pnpm-native run build migrate [OPTIONS]


Options:
  -v, --verbose...  Enables verbose logging
  -h, --help        Print help
  -V, --version     Print version
```

### `info`

**npm**

```sh
npm run tauri info
```

**yarn**

```sh
yarn tauri info
```

**pnpm**

```sh
pnpm tauri info
```

**deno**

```sh
deno task tauri info
```

**bun**

```sh
bun tauri info
```

**cargo**

```sh
cargo tauri info
```

```plaintext
Show a concise list of information about the environment, Rust, Node.js and their versions as well as a few relevant project configurations


Usage: pnpm-native run build info [OPTIONS]


Options:
      --interactive  Interactive mode to apply automatic fixes
  -v, --verbose...   Enables verbose logging
  -h, --help         Print help
  -V, --version      Print version
```

### `add`

**npm**

```sh
npm run tauri add
```

**yarn**

```sh
yarn tauri add
```

**pnpm**

```sh
pnpm tauri add
```

**deno**

```sh
deno task tauri add
```

**bun**

```sh
bun tauri add
```

**cargo**

```sh
cargo tauri add
```

```plaintext
Add a tauri plugin to the project


Usage: pnpm-native run build add [OPTIONS] <PLUGIN>


Arguments:
  <PLUGIN>  The plugin to add


Options:
  -t, --tag <TAG>        Git tag to use
  -v, --verbose...       Enables verbose logging
  -r, --rev <REV>        Git rev to use
  -b, --branch <BRANCH>  Git branch to use
      --no-fmt           Don't format code with rustfmt
  -h, --help             Print help
  -V, --version          Print version
```

### `remove`

**npm**

```sh
npm run tauri remove
```

**yarn**

```sh
yarn tauri remove
```

**pnpm**

```sh
pnpm tauri remove
```

**deno**

```sh
deno task tauri remove
```

**bun**

```sh
bun tauri remove
```

**cargo**

```sh
cargo tauri remove
```

```plaintext
Remove a tauri plugin from the project


Usage: pnpm-native run build remove [OPTIONS] <PLUGIN>


Arguments:
  <PLUGIN>  The plugin to remove


Options:
  -v, --verbose...  Enables verbose logging
  -h, --help        Print help
  -V, --version     Print version
```

### `plugin`

**npm**

```sh
npm run tauri plugin
```

**yarn**

```sh
yarn tauri plugin
```

**pnpm**

```sh
pnpm tauri plugin
```

**deno**

```sh
deno task tauri plugin
```

**bun**

```sh
bun tauri plugin
```

**cargo**

```sh
cargo tauri plugin
```

```plaintext
Manage or create Tauri plugins


Usage: pnpm-native run build plugin [OPTIONS] <COMMAND>


Commands:
  new      Initializes a new Tauri plugin project
  init     Initialize a Tauri plugin project on an existing directory
  android  Manage the Android project for a Tauri plugin
  ios      Manage the iOS project for a Tauri plugin
  help     Print this message or the help of the given subcommand(s)


Options:
  -v, --verbose...  Enables verbose logging
  -h, --help        Print help
  -V, --version     Print version
```

#### `plugin new`

**npm**

```sh
npm run tauri plugin new
```

**yarn**

```sh
yarn tauri plugin new
```

**pnpm**

```sh
pnpm tauri plugin new
```

**deno**

```sh
deno task tauri plugin new
```

**bun**

```sh
bun tauri plugin new
```

**cargo**

```sh
cargo tauri plugin new
```

```plaintext
Initializes a new Tauri plugin project


Usage: pnpm-native run build plugin new [OPTIONS] <PLUGIN_NAME>


Arguments:
  <PLUGIN_NAME>
          Name of your Tauri plugin


Options:
      --no-api
          Initializes a Tauri plugin without the TypeScript API


  -v, --verbose...
          Enables verbose logging


      --no-example
          Initialize without an example project


  -d, --directory <DIRECTORY>
          Set target directory for init


  -a, --author <AUTHOR>
          Author name


      --android
          Whether to initialize an Android project for the plugin


      --ios
          Whether to initialize an iOS project for the plugin


      --mobile
          Whether to initialize Android and iOS projects for the plugin


      --ios-framework <IOS_FRAMEWORK>
          Type of framework to use for the iOS project


          [default: spm]


          Possible values:
          - spm:   Swift Package Manager project
          - xcode: Xcode project


      --github-workflows
          Generate github workflows


  -t, --tauri-path <TAURI_PATH>
          Path of the Tauri project to use (relative to the cwd)


  -h, --help
          Print help (see a summary with '-h')


  -V, --version
          Print version
```

#### `plugin init`

**npm**

```sh
npm run tauri plugin init
```

**yarn**

```sh
yarn tauri plugin init
```

**pnpm**

```sh
pnpm tauri plugin init
```

**deno**

```sh
deno task tauri plugin init
```

**bun**

```sh
bun tauri plugin init
```

**cargo**

```sh
cargo tauri plugin init
```

```plaintext
Initialize a Tauri plugin project on an existing directory


Usage: pnpm-native run build plugin init [OPTIONS] [PLUGIN_NAME]


Arguments:
  [PLUGIN_NAME]
          Name of your Tauri plugin. If not specified, it will be inferred from the current directory


Options:
      --no-api
          Initializes a Tauri plugin without the TypeScript API


  -v, --verbose...
          Enables verbose logging


      --no-example
          Initialize without an example project


  -d, --directory <DIRECTORY>
          Set target directory for init


          [default: /opt/build/repo/packages/cli-generator]


  -a, --author <AUTHOR>
          Author name


      --android
          Whether to initialize an Android project for the plugin


      --ios
          Whether to initialize an iOS project for the plugin


      --mobile
          Whether to initialize Android and iOS projects for the plugin


      --ios-framework <IOS_FRAMEWORK>
          Type of framework to use for the iOS project


          [default: spm]


          Possible values:
          - spm:   Swift Package Manager project
          - xcode: Xcode project


      --github-workflows
          Generate github workflows


  -t, --tauri-path <TAURI_PATH>
          Path of the Tauri project to use (relative to the cwd)


  -h, --help
          Print help (see a summary with '-h')


  -V, --version
          Print version
```

#### `plugin android`

**npm**

```sh
npm run tauri plugin android
```

**yarn**

```sh
yarn tauri plugin android
```

**pnpm**

```sh
pnpm tauri plugin android
```

**deno**

```sh
deno task tauri plugin android
```

**bun**

```sh
bun tauri plugin android
```

**cargo**

```sh
cargo tauri plugin android
```

```plaintext
Manage the Android project for a Tauri plugin


Usage: pnpm-native run build plugin android [OPTIONS] <COMMAND>


Commands:
  init  Initializes the Android project for an existing Tauri plugin
  help  Print this message or the help of the given subcommand(s)


Options:
  -v, --verbose...  Enables verbose logging
  -h, --help        Print help
  -V, --version     Print version
```

##### `plugin android init`

**npm**

```sh
npm run tauri plugin android init
```

**yarn**

```sh
yarn tauri plugin android init
```

**pnpm**

```sh
pnpm tauri plugin android init
```

**deno**

```sh
deno task tauri plugin android init
```

**bun**

```sh
bun tauri plugin android init
```

**cargo**

```sh
cargo tauri plugin android init
```

```plaintext
Initializes the Android project for an existing Tauri plugin


Usage: pnpm-native run build plugin android init [OPTIONS] [PLUGIN_NAME]


Arguments:
  [PLUGIN_NAME]  Name of your Tauri plugin. Must match the current plugin's name. If not specified, it will be inferred from the current directory


Options:
  -o, --out-dir <OUT_DIR>  The output directory [default: /opt/build/repo/packages/cli-generator]
  -v, --verbose...         Enables verbose logging
  -h, --help               Print help
  -V, --version            Print version
```

#### `plugin ios`

**npm**

```sh
npm run tauri plugin ios
```

**yarn**

```sh
yarn tauri plugin ios
```

**pnpm**

```sh
pnpm tauri plugin ios
```

**deno**

```sh
deno task tauri plugin ios
```

**bun**

```sh
bun tauri plugin ios
```

**cargo**

```sh
cargo tauri plugin ios
```

```plaintext
Manage the iOS project for a Tauri plugin


Usage: pnpm-native run build plugin ios [OPTIONS] <COMMAND>


Commands:
  init  Initializes the iOS project for an existing Tauri plugin
  help  Print this message or the help of the given subcommand(s)


Options:
  -v, --verbose...  Enables verbose logging
  -h, --help        Print help
  -V, --version     Print version
```

##### `plugin ios init`

**npm**

```sh
npm run tauri plugin ios init
```

**yarn**

```sh
yarn tauri plugin ios init
```

**pnpm**

```sh
pnpm tauri plugin ios init
```

**deno**

```sh
deno task tauri plugin ios init
```

**bun**

```sh
bun tauri plugin ios init
```

**cargo**

```sh
cargo tauri plugin ios init
```

```plaintext
Initializes the iOS project for an existing Tauri plugin


Usage: pnpm-native run build plugin ios init [OPTIONS] [PLUGIN_NAME]


Arguments:
  [PLUGIN_NAME]
          Name of your Tauri plugin. Must match the current plugin's name. If not specified, it will be inferred from the current directory


Options:
  -o, --out-dir <OUT_DIR>
          The output directory


          [default: /opt/build/repo/packages/cli-generator]


  -v, --verbose...
          Enables verbose logging


      --ios-framework <IOS_FRAMEWORK>
          Type of framework to use for the iOS project


          [default: spm]


          Possible values:
          - spm:   Swift Package Manager project
          - xcode: Xcode project


  -h, --help
          Print help (see a summary with '-h')


  -V, --version
          Print version
```

### `icon`

**npm**

```sh
npm run tauri icon
```

**yarn**

```sh
yarn tauri icon
```

**pnpm**

```sh
pnpm tauri icon
```

**deno**

```sh
deno task tauri icon
```

**bun**

```sh
bun tauri icon
```

**cargo**

```sh
cargo tauri icon
```

```plaintext
Generate various icons for all major platforms


Usage: pnpm-native run build icon [OPTIONS] [INPUT]


Arguments:
  [INPUT]
          Path to the source icon (squared PNG or SVG file with transparency) or a manifest file.


          The manifest file is a JSON file with the following structure: { "default": "app-icon.png", "bg_color": "#fff", "android_bg": "app-icon-bg.png", "android_fg": "app-icon-fg.png", "android_fg_scale": 85, "android_monochrome": "app-icon-monochrome.png" }


          All file paths defined in the manifest JSON are relative to the manifest file path.


          Only the `default` manifest property is required.


          The `bg_color` manifest value overwrites the `--ios-color` option if set.


          [default: ./app-icon.png]


Options:
  -o, --output <OUTPUT>
          Output directory. Default: 'icons' directory next to the tauri.conf.json file


  -v, --verbose...
          Enables verbose logging


  -p, --png <PNG>
          Custom PNG icon sizes to generate. When set, the default icons are not generated


      --ios-color <IOS_COLOR>
          The background color of the iOS icon - string as defined in the W3C's CSS Color Module Level 4 <https://www.w3.org/TR/css-color-4/>


          [default: #fff]


  -h, --help
          Print help (see a summary with '-h')


  -V, --version
          Print version
```

### `signer`

**npm**

```sh
npm run tauri signer
```

**yarn**

```sh
yarn tauri signer
```

**pnpm**

```sh
pnpm tauri signer
```

**deno**

```sh
deno task tauri signer
```

**bun**

```sh
bun tauri signer
```

**cargo**

```sh
cargo tauri signer
```

```plaintext
Generate signing keys for Tauri updater or sign files


Usage: pnpm-native run build signer [OPTIONS] <COMMAND>


Commands:
  sign      Sign a file
  generate  Generate a new signing key to sign files
  help      Print this message or the help of the given subcommand(s)


Options:
  -v, --verbose...  Enables verbose logging
  -h, --help        Print help
  -V, --version     Print version
```

#### `signer sign`

**npm**

```sh
npm run tauri signer sign
```

**yarn**

```sh
yarn tauri signer sign
```

**pnpm**

```sh
pnpm tauri signer sign
```

**deno**

```sh
deno task tauri signer sign
```

**bun**

```sh
bun tauri signer sign
```

**cargo**

```sh
cargo tauri signer sign
```

```plaintext
Sign a file


Usage: pnpm-native run build signer sign [OPTIONS] <FILE>


Arguments:
  <FILE>
          Sign the specified file


Options:
  -k, --private-key <PRIVATE_KEY>
          Load the private key from a string


          [env: TAURI_SIGNING_PRIVATE_KEY=]


  -v, --verbose...
          Enables verbose logging


  -f, --private-key-path <PRIVATE_KEY_PATH>
          Load the private key from a file


          [env: TAURI_SIGNING_PRIVATE_KEY_PATH=]


  -p, --password <PASSWORD>
          Set private key password when signing


          [env: TAURI_SIGNING_PRIVATE_KEY_PASSWORD=]


      --app-version <APP_VERSION>
          Bind the signature to this app version.


          The version is embedded in the signature's trusted comment, which is covered by the signature itself. Updaters configured with `requireSignedVersion` reject an update whose manifest announces a different version than the one signed here, which prevents a tampered manifest from pairing a new version number with an older release.


          `tauri build` sets this automatically; pass it when signing updater artifacts by hand.


  -h, --help
          Print help (see a summary with '-h')


  -V, --version
          Print version
```

#### `signer generate`

**npm**

```sh
npm run tauri signer generate
```

**yarn**

```sh
yarn tauri signer generate
```

**pnpm**

```sh
pnpm tauri signer generate
```

**deno**

```sh
deno task tauri signer generate
```

**bun**

```sh
bun tauri signer generate
```

**cargo**

```sh
cargo tauri signer generate
```

```plaintext
Generate a new signing key to sign files


Usage: pnpm-native run build signer generate [OPTIONS]


Options:
  -p, --password <PASSWORD>      Set private key password when signing
  -v, --verbose...               Enables verbose logging
  -w, --write-keys <WRITE_KEYS>  Write private key to a file
  -f, --force                    Overwrite private key even if it exists on the specified path
      --ci                       Skip prompting for values [env: CI=true]
  -h, --help                     Print help
  -V, --version                  Print version
```

### `completions`

**npm**

```sh
npm run tauri completions
```

**yarn**

```sh
yarn tauri completions
```

**pnpm**

```sh
pnpm tauri completions
```

**deno**

```sh
deno task tauri completions
```

**bun**

```sh
bun tauri completions
```

**cargo**

```sh
cargo tauri completions
```

```plaintext
Generate Tauri CLI shell completions for Bash, Zsh, PowerShell or Fish


Usage: pnpm-native run build completions [OPTIONS] --shell <SHELL>


Options:
  -s, --shell <SHELL>    Shell to generate a completion script for. [possible values: bash, elvish, fish, powershell, zsh]
  -v, --verbose...       Enables verbose logging
  -o, --output <OUTPUT>  Output file for the shell completions. By default the completions are printed to stdout
  -h, --help             Print help
  -V, --version          Print version
```

### `permission`

**npm**

```sh
npm run tauri permission
```

**yarn**

```sh
yarn tauri permission
```

**pnpm**

```sh
pnpm tauri permission
```

**deno**

```sh
deno task tauri permission
```

**bun**

```sh
bun tauri permission
```

**cargo**

```sh
cargo tauri permission
```

```plaintext
Manage or create permissions for your app or plugin


Usage: pnpm-native run build permission [OPTIONS] <COMMAND>


Commands:
  new   Create a new permission file
  add   Add a permission to capabilities
  rm    Remove a permission file, and its reference from any capability
  ls    List permissions available to your application
  help  Print this message or the help of the given subcommand(s)


Options:
  -v, --verbose...  Enables verbose logging
  -h, --help        Print help
  -V, --version     Print version
```

#### `permission new`

**npm**

```sh
npm run tauri permission new
```

**yarn**

```sh
yarn tauri permission new
```

**pnpm**

```sh
pnpm tauri permission new
```

**deno**

```sh
deno task tauri permission new
```

**bun**

```sh
bun tauri permission new
```

**cargo**

```sh
cargo tauri permission new
```

```plaintext
Create a new permission file


Usage: pnpm-native run build permission new [OPTIONS] [IDENTIFIER]


Arguments:
  [IDENTIFIER]  Permission identifier


Options:
      --description <DESCRIPTION>  Permission description
  -v, --verbose...                 Enables verbose logging
  -a, --allow <ALLOW>              List of commands to allow
  -d, --deny <DENY>                List of commands to deny
      --format <FORMAT>            Output file format [default: json] [possible values: json, toml]
  -o, --out <OUT>                  The output file
  -h, --help                       Print help
  -V, --version                    Print version
```

#### `permission add`

**npm**

```sh
npm run tauri permission add
```

**yarn**

```sh
yarn tauri permission add
```

**pnpm**

```sh
pnpm tauri permission add
```

**deno**

```sh
deno task tauri permission add
```

**bun**

```sh
bun tauri permission add
```

**cargo**

```sh
cargo tauri permission add
```

```plaintext
Add a permission to capabilities


Usage: pnpm-native run build permission add [OPTIONS] <IDENTIFIER> [CAPABILITY]


Arguments:
  <IDENTIFIER>  Permission to add
  [CAPABILITY]  Capability to add the permission to


Options:
  -v, --verbose...  Enables verbose logging
  -h, --help        Print help
  -V, --version     Print version
```

#### `permission rm`

**npm**

```sh
npm run tauri permission rm
```

**yarn**

```sh
yarn tauri permission rm
```

**pnpm**

```sh
pnpm tauri permission rm
```

**deno**

```sh
deno task tauri permission rm
```

**bun**

```sh
bun tauri permission rm
```

**cargo**

```sh
cargo tauri permission rm
```

```plaintext
Remove a permission file, and its reference from any capability


Usage: pnpm-native run build permission rm [OPTIONS] <IDENTIFIER>


Arguments:
  <IDENTIFIER>
          Permission to remove.


          To remove all permissions for a given plugin, provide `<plugin-name>:*`


Options:
  -v, --verbose...
          Enables verbose logging


  -h, --help
          Print help (see a summary with '-h')


  -V, --version
          Print version
```

#### `permission ls`

**npm**

```sh
npm run tauri permission ls
```

**yarn**

```sh
yarn tauri permission ls
```

**pnpm**

```sh
pnpm tauri permission ls
```

**deno**

```sh
deno task tauri permission ls
```

**bun**

```sh
bun tauri permission ls
```

**cargo**

```sh
cargo tauri permission ls
```

```plaintext
List permissions available to your application


Usage: pnpm-native run build permission ls [OPTIONS] [PLUGIN]


Arguments:
  [PLUGIN]  Name of the plugin to list permissions


Options:
  -f, --filter <FILTER>  Permission identifier filter
  -v, --verbose...       Enables verbose logging
  -h, --help             Print help
  -V, --version          Print version
```

### `capability`

**npm**

```sh
npm run tauri capability
```

**yarn**

```sh
yarn tauri capability
```

**pnpm**

```sh
pnpm tauri capability
```

**deno**

```sh
deno task tauri capability
```

**bun**

```sh
bun tauri capability
```

**cargo**

```sh
cargo tauri capability
```

```plaintext
Manage or create capabilities for your app


Usage: pnpm-native run build capability [OPTIONS] <COMMAND>


Commands:
  new   Create a new permission file
  help  Print this message or the help of the given subcommand(s)


Options:
  -v, --verbose...  Enables verbose logging
  -h, --help        Print help
  -V, --version     Print version
```

#### `capability new`

**npm**

```sh
npm run tauri capability new
```

**yarn**

```sh
yarn tauri capability new
```

**pnpm**

```sh
pnpm tauri capability new
```

**deno**

```sh
deno task tauri capability new
```

**bun**

```sh
bun tauri capability new
```

**cargo**

```sh
cargo tauri capability new
```

```plaintext
Create a new permission file


Usage: pnpm-native run build capability new [OPTIONS] [IDENTIFIER]


Arguments:
  [IDENTIFIER]  Capability identifier


Options:
      --description <DESCRIPTION>  Capability description
  -v, --verbose...                 Enables verbose logging
      --windows <WINDOWS>          Capability windows
      --permission <PERMISSION>    Capability permissions
      --format <FORMAT>            Output file format [default: json] [possible values: json, toml]
  -o, --out <OUT>                  The output file
  -h, --help                       Print help
  -V, --version                    Print version
```

### `inspect`

**npm**

```sh
npm run tauri inspect
```

**yarn**

```sh
yarn tauri inspect
```

**pnpm**

```sh
pnpm tauri inspect
```

**deno**

```sh
deno task tauri inspect
```

**bun**

```sh
bun tauri inspect
```

**cargo**

```sh
cargo tauri inspect
```

```plaintext
Inspect values used by Tauri


Usage: pnpm-native run build inspect [OPTIONS] <COMMAND>


Commands:
  wix-upgrade-code  Print the default Upgrade Code used by MSI installer derived from productName
  help              Print this message or the help of the given subcommand(s)


Options:
  -v, --verbose...  Enables verbose logging
  -h, --help        Print help
  -V, --version     Print version
```

#### `inspect wix-upgrade-code`

**npm**

```sh
npm run tauri inspect wix-upgrade-code
```

**yarn**

```sh
yarn tauri inspect wix-upgrade-code
```

**pnpm**

```sh
pnpm tauri inspect wix-upgrade-code
```

**deno**

```sh
deno task tauri inspect wix-upgrade-code
```

**bun**

```sh
bun tauri inspect wix-upgrade-code
```

**cargo**

```sh
cargo tauri inspect wix-upgrade-code
```

```plaintext
Print the default Upgrade Code used by MSI installer derived from productName


Usage: pnpm-native run build inspect wix-upgrade-code [OPTIONS]


Options:
  -v, --verbose...  Enables verbose logging
  -h, --help        Print help
  -V, --version     Print version
```
