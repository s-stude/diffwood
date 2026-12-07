# DMG

Source: https://v2.tauri.app/distribute/dmg/

The DMG (Apple Disk Image) format is a common macOS installer file that wraps your [App Bundle](https://v2.tauri.app/distribute/macos-application-bundle/) in a user-friendly installation window.

The installer window includes your app icon and the Applications folder icon, where the user is expected to drag the app icon to the Applications folder icon to install it. It is the most common installation method for macOS applications distributed outside the App Store.

This guide only covers details for distributing apps outside the App Store using the DMG format. See the [App Bundle distribution guide](https://v2.tauri.app/distribute/macos-application-bundle/) for more information on macOS distribution options and configurations. To distribute your macOS app in the App Store, see the [App Store distribution guide](https://v2.tauri.app/distribute/app-store/).

To create an Apple Disk Image for your app you can use the Tauri CLI and run the `tauri build` command in a Mac computer:

**npm**

```sh
npm run tauri build -- --bundles dmg
```

**yarn**

```sh
yarn tauri build --bundles dmg
```

**pnpm**

```sh
pnpm tauri build --bundles dmg
```

**deno**

```sh
deno task tauri build --bundles dmg
```

**bun**

```sh
bun tauri build --bundles dmg
```

**cargo**

```sh
cargo tauri build --bundles dmg
```

![Standard DMG window](https://v2.tauri.app/_astro/standard-dmg-light.DwnO_utB_2qN4sD.webp) ![Standard DMG window](https://v2.tauri.app/_astro/standard-dmg-dark.DDFg0R9E_Z1Ofxfz.webp)

> **Note**
> 
> GUI apps on macOS and Linux do not inherit the `$PATH` from your shell dotfiles (`.bashrc`, `.bash_profile`, `.zshrc`, etc). Check out Tauri’s [fix-path-env-rs](https://github.com/tauri-apps/fix-path-env-rs) crate to fix this issue.

## Window background

You can set a custom background image to the DMG installation window with the \[`tauri.conf.json > bundle > macOS > dmg > background`\] configuration option:

_tauri.conf.json_

```json
{
  "bundle": {
    "macOS": {
      "dmg": {
        "background": "./images/"
      }
    }
  }
}
```

For instance your DMG background image can include an arrow to indicate to the user that it must drag the app icon to the Applications folder.

## Window size and position

The default window size is 660x400. If you need a different size to fit your custom background image, set the \[`tauri.conf.json > bundle > macOS > dmg > windowSize`\] configuration:

_tauri.conf.json_

```json
{
  "bundle": {
    "macOS": {
      "dmg": {
        "windowSize": {
          "width": 800,
          "height": 600
        }
      }
    }
  }
}
```

Additionally you can set the initial window position via \[`tauri.conf.json > bundle > macOS > dmg > windowPosition`\]:

_tauri.conf.json_

```json
{
  "bundle": {
    "macOS": {
      "dmg": {
        "windowPosition": {
          "x": 400,
          "y": 400
        }
      }
    }
  }
}
```

## Icon position

You can change the app and _Applications folder_ icon position with the [appPosition](https://v2.tauri.app/reference/config/#appposition) and [applicationFolderPosition](https://v2.tauri.app/reference/config/#applicationfolderposition) configuration values respectively:

_tauri.conf.json_

```json
{
  "bundle": {
    "macOS": {
      "dmg": {
        "appPosition": {
          "x": 180,
          "y": 220
        },
        "applicationFolderPosition": {
          "x": 480,
          "y": 220
        }
      }
    }
  }
}
```

> **Caution**
> 
> Due to a known issue, icon sizes and positions are not applied when creating DMGs on CI/CD platforms. See [tauri-apps/tauri#1731](https://github.com/tauri-apps/tauri/issues/1731) for more information.
