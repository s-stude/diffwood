# Dialog

Source: https://v2.tauri.app/plugin/dialog/

[GitHub](https://github.com/tauri-apps/plugins-workspace/tree/v2/plugins/dialog)[npm](https://www.npmx.dev/package/@tauri-apps/plugin-dialog)[crates.io](https://crates.io/crates/tauri-plugin-dialog)

API Reference:[JavaScript API Reference](https://v2.tauri.app/reference/javascript/dialog/)[](https://docs.rs/tauri-plugin-dialog)

Native system dialogs for opening and saving files along with message dialogs.

## Supported Platforms

_This plugin requires a Rust version of at least **1.77.2**_

| Platform | Level | Notes |
| --- | --- | --- |
| windows | Full support |  |
| linux | Full support |  |
| macos | Full support |  |
| android | Partial support | Does not support folder picker |
| ios | Partial support | Does not support folder picker |

## Setup

Install the dialog plugin to get started.

**Automatic**

Use your project’s package manager to add the dependency:

**npm**

**yarn**

**pnpm**

**deno**

**bun**

**cargo**

**Manual**

```sh
npm run tauri add dialog
```

**npm**

```sh
yarn run tauri add dialog
```

**yarn**

```sh
pnpm tauri add dialog
```

**pnpm**

```sh
deno task tauri add dialog
```

**deno**

```sh
bun tauri add dialog
```

**bun**

```sh
cargo tauri add dialog
```

**cargo**

1.  Run the following command in the `src-tauri` folder to add the plugin to the project’s dependencies in `Cargo.toml`:
    
    ```sh
    cargo add tauri-plugin-dialog
    ```
    
2.  Modify `lib.rs` to initialize the plugin:
    
    _src-tauri/src/lib.rs_
    
    ```rust
    #[cfg_attr(mobile, tauri::mobile_entry_point)]
    pub fn run() {
        tauri::Builder::default()
            .plugin(tauri_plugin_dialog::init())
            .run(tauri::generate_context!())
            .expect("error while running tauri application");
    }
    ```
    
3.  If you’d like create dialogs in JavaScript, install the npm package as well:
    
    **npm**
    
    **yarn**
    
    **pnpm**
    
    **deno**
    
    **bun**
    

**npm**

```sh
npm install @tauri-apps/plugin-dialog
```

**yarn**

```sh
yarn add @tauri-apps/plugin-dialog
```

**pnpm**

```sh
pnpm add @tauri-apps/plugin-dialog
```

**deno**

```sh
deno add npm:@tauri-apps/plugin-dialog
```

**bun**

```sh
bun add @tauri-apps/plugin-dialog
```

## Usage

The dialog plugin is available in both JavaScript and Rust. Here’s how you can use it:

in JavaScript:

-   [Create Yes/No Dialog](https://v2.tauri.app/plugin/dialog/#create-yesno-dialog)
-   [Create Ok/Cancel Dialog](https://v2.tauri.app/plugin/dialog/#create-okcancel-dialog)
-   [Create Message Dialog](https://v2.tauri.app/plugin/dialog/#create-message-dialog)
-   [Open a File Selector Dialog](https://v2.tauri.app/plugin/dialog/#open-a-file-selector-dialog)
-   [Save to File Dialog](https://v2.tauri.app/plugin/dialog/#save-to-file-dialog)

in Rust:

-   [Build an Ask Dialog](https://v2.tauri.app/plugin/dialog/#build-an-ask-dialog)
-   [Build a Message Dialog](https://v2.tauri.app/plugin/dialog/#build-a-message-dialog)
-   [Build a File Selector Dialog](https://v2.tauri.app/plugin/dialog/#build-a-file-selector-dialog)

> **Note**
> 
> The file dialog APIs returns file system paths on Linux, Windows and macOS.
> 
> On iOS, a `file://<path>` URIs are returned.
> 
> On Android, [content URIs](https://developer.android.com/guide/topics/providers/content-provider-basics) are returned.
> 
> The [filesystem plugin](https://v2.tauri.app/plugin/file-system/) works with any path format out of the box.

### JavaScript

See all [Dialog Options](https://v2.tauri.app/reference/javascript/dialog/) at the JavaScript API reference.

#### Create Yes/No Dialog

Shows a question dialog with `Yes` and `No` buttons.

```javascript
import { ask } from '@tauri-apps/plugin-dialog';
// when using `"withGlobalTauri": true`, you may use
// const { ask } = window.__TAURI__.dialog;


// Create a Yes/No dialog
const answer = await ask('This action cannot be reverted. Are you sure?', {
  title: 'Tauri',
  kind: 'warning',
});


console.log(answer);
// Prints boolean to the console
```

#### Create Ok/Cancel Dialog

Shows a question dialog with `Ok` and `Cancel` buttons.

```javascript
import { confirm } from '@tauri-apps/plugin-dialog';
// when using `"withGlobalTauri": true`, you may use
// const { confirm } = window.__TAURI__.dialog;


// Creates a confirmation Ok/Cancel dialog
const confirmation = await confirm(
  'This action cannot be reverted. Are you sure?',
  { title: 'Tauri', kind: 'warning' }
);


console.log(confirmation);
// Prints boolean to the console
```

#### Create Message Dialog

Shows a message dialog with an `Ok` button. Keep in mind that if the user closes the dialog it will return `false`.

```javascript
import { message } from '@tauri-apps/plugin-dialog';
// when using `"withGlobalTauri": true`, you may use
// const { message } = window.__TAURI__.dialog;


// Shows message
await message('File not found', { title: 'Tauri', kind: 'error' });
```

#### Open a File Selector Dialog

Open a file/directory selection dialog.

The `multiple` option controls whether the dialog allows multiple selection or not, while the `directory`, whether is a directory selection or not.

```javascript
import { open } from '@tauri-apps/plugin-dialog';
// when using `"withGlobalTauri": true`, you may use
// const { open } = window.__TAURI__.dialog;


// Open a dialog
const file = await open({
  multiple: false,
  directory: false,
});
console.log(file);
// Prints file path or URI
```

#### Save to File Dialog

Open a file/directory save dialog.

```javascript
import { save } from '@tauri-apps/plugin-dialog';
// when using `"withGlobalTauri": true`, you may use
// const { save } = window.__TAURI__.dialog;


// Prompt to save a 'My Filter' with extension .png or .jpeg
const path = await save({
  filters: [
    {
      name: 'My Filter',
      extensions: ['png', 'jpeg'],
    },
  ],
});
console.log(path);
// Prints the chosen path
```

* * *

### Rust

Refer to the [Rust API reference](https://docs.rs/tauri-plugin-dialog/) to see all available options.

#### Build an Ask Dialog

Shows a question dialog with `Absolutely` and `Totally` buttons.

```rust
use tauri_plugin_dialog::{DialogExt, MessageDialogButtons};


let answer = app.dialog()
        .message("Tauri is Awesome")
        .title("Tauri is Awesome")
        .buttons(MessageDialogButtons::OkCancelCustom("Absolutely", "Totally"))
        .blocking_show();
```

If you need a non blocking operation you can use `show()` instead:

```rust
use tauri_plugin_dialog::{DialogExt, MessageDialogButtons};


app.dialog()
    .message("Tauri is Awesome")
    .title("Tauri is Awesome")
   .buttons(MessageDialogButtons::OkCancelCustom("Absolutely", "Totally"))
    .show(|result| match result {
        true => // do something,
        false =>// do something,
    });
```

#### Build a Message Dialog

Shows a message dialog with an `Ok` button. Keep in mind that if the user closes the dialog it will return `false`.

```rust
use tauri_plugin_dialog::{DialogExt, MessageDialogKind};


let ans = app.dialog()
    .message("File not found")
    .kind(MessageDialogKind::Error)
    .title("Warning")
    .blocking_show();
```

If you need a non blocking operation you can use `show()` instead:

```rust
use tauri_plugin_dialog::{DialogExt, MessageDialogButtons, MessageDialogKind};


app.dialog()
    .message("Tauri is Awesome")
    .kind(MessageDialogKind::Info)
    .title("Information")
    .buttons(MessageDialogButtons::OkCustom("Absolutely"))
    .show(|result| match result {
        true => // do something,
        false => // do something,
    });
```

#### Build a File Selector Dialog

#### Pick Files

```rust
use tauri_plugin_dialog::DialogExt;


let file_path = app.dialog().file().blocking_pick_file();
// return a file_path `Option`, or `None` if the user closes the dialog
```

If you need a non blocking operation you can use `pick_file()` instead:

```rust
use tauri_plugin_dialog::DialogExt;


app.dialog().file().pick_file(|file_path| {
    // return a file_path `Option`, or `None` if the user closes the dialog
    })
```

#### Save Files

```rust
use tauri_plugin_dialog::DialogExt;


let file_path = app
    .dialog()
    .file()
    .add_filter("My Filter", &["png", "jpeg"])
    .blocking_save_file();
    // do something with the optional file path here
    // the file path is `None` if the user closed the dialog
```

or, alternatively:

```rust
use tauri_plugin_dialog::DialogExt;


app.dialog()
    .file()
    .add_filter("My Filter", &["png", "jpeg"])
    .pick_file(|file_path| {
        // return a file_path `Option`, or `None` if the user closes the dialog
    });
```

## [Default Permission](https://v2.tauri.app/plugin/dialog/#default-permission)

This permission set configures the types of dialogs available from the dialog plugin.

#### [Granted Permissions](https://v2.tauri.app/plugin/dialog/#granted-permissions)

All dialog types are enabled.

#### This default permission set includes the following:

-   `allow-message`
-   `allow-save`
-   `allow-open`

## Permission Table

| Identifier | Description |
| --- | --- |
| `dialog:allow-ask` | Enables the ask command without any pre-configured scope. (**DEPRECATED**: This is now an alias to `allow-message` and will be removed in v3) |
| `dialog:deny-ask` | Denies the ask command without any pre-configured scope. (**DEPRECATED**: This is now an alias to `deny-message` and will be removed in v3) |
| `dialog:allow-message` | Enables the message command without any pre-configured scope. |
| `dialog:deny-message` | Denies the message command without any pre-configured scope. |
| `dialog:allow-open` | Enables the open command without any pre-configured scope. |
| `dialog:deny-open` | Denies the open command without any pre-configured scope. |
| `dialog:allow-save` | Enables the save command without any pre-configured scope. |
| `dialog:deny-save` | Denies the save command without any pre-configured scope. |
| `dialog:allow-confirm` | Enables the confirm command without any pre-configured scope. (**DEPRECATED**: This is now an alias to `allow-message` and will be removed in v3) |
| `dialog:deny-confirm` | Denies the confirm command without any pre-configured scope. (**DEPRECATED**: This is now an alias to `deny-message` and will be removed in v3) |
