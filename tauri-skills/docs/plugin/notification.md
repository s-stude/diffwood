# Notifications

Source: https://v2.tauri.app/plugin/notification/

[GitHub](https://github.com/tauri-apps/plugins-workspace/tree/v2/plugins/notification)[npm](https://www.npmx.dev/package/@tauri-apps/plugin-notification)[crates.io](https://crates.io/crates/tauri-plugin-notification)

API Reference:[JavaScript API Reference](https://v2.tauri.app/reference/javascript/notification/)[](https://docs.rs/tauri-plugin-notification)

Send native notifications to your user using the notification plugin.

## Supported Platforms

_This plugin requires a Rust version of at least **1.77.2**_

| Platform | Level | Notes |
| --- | --- | --- |
| windows | Full support | Only works for installed apps. Shows powershell name & icon in development. |
| linux | Full support |  |
| macos | Full support |  |
| android | Full support |  |
| ios | Full support |  |

## Setup

Install the notifications plugin to get started.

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
npm run tauri add notification
```

**npm**

```sh
yarn run tauri add notification
```

**yarn**

```sh
pnpm tauri add notification
```

**pnpm**

```sh
deno task tauri add notification
```

**deno**

```sh
bun tauri add notification
```

**bun**

```sh
cargo tauri add notification
```

**cargo**

1.  Run the following command in the `src-tauri` folder to add the plugin to the project’s dependencies in `Cargo.toml`:
    
    ```sh
    cargo add tauri-plugin-notification
    ```
    
2.  Modify `lib.rs` to initialize the plugin:
    
    _src-tauri/src/lib.rs_
    
    ```rust
    #[cfg_attr(mobile, tauri::mobile_entry_point)]
    pub fn run() {
        tauri::Builder::default()
            .plugin(tauri_plugin_notification::init())
            .run(tauri::generate_context!())
            .expect("error while running tauri application");
    }
    ```
    
3.  If you’d like to use notifications in JavaScript then install the npm package as well:
    
    **npm**
    
    **yarn**
    
    **pnpm**
    
    **deno**
    
    **bun**
    

**npm**

```sh
npm install @tauri-apps/plugin-notification
```

**yarn**

```sh
yarn add @tauri-apps/plugin-notification
```

**pnpm**

```sh
pnpm add @tauri-apps/plugin-notification
```

**deno**

```sh
deno add npm:@tauri-apps/plugin-notification
```

**bun**

```sh
bun add @tauri-apps/plugin-notification
```

## Usage

Here are a few examples of how to use the notification plugin:

-   [Send notification to users](https://v2.tauri.app/plugin/notification/#send-notification)
-   [Add an action to a notification](https://v2.tauri.app/plugin/notification/#actions)
-   [Add an attachment to a notification](https://v2.tauri.app/plugin/notification/#attachments)
-   [Send a notification in a specific channel](https://v2.tauri.app/plugin/notification/#channels)

The notification plugin is available in both JavaScript and Rust.

### Send Notification

Follow these steps to send a notification:

1.  Check if permission is granted
    
2.  Request permission if not granted
    
3.  Send the notification
    

**JavaScript**

```javascript
import {
  isPermissionGranted,
  requestPermission,
  sendNotification,
} from '@tauri-apps/plugin-notification';
// when using `"withGlobalTauri": true`, you may use
// const { isPermissionGranted, requestPermission, sendNotification, } = window.__TAURI__.notification;


// Do you have permission to send a notification?
let permissionGranted = await isPermissionGranted();


// If not we need to request it
if (!permissionGranted) {
  const permission = await requestPermission();
  permissionGranted = permission === 'granted';
}


// Once permission has been granted we can send the notification
if (permissionGranted) {
  sendNotification({ title: 'Tauri', body: 'Tauri is awesome!' });
}
```

**Rust**

```rust
tauri::Builder::default()
    .plugin(tauri_plugin_notification::init())
    .setup(|app| {
        use tauri_plugin_notification::NotificationExt;
        app.notification()
            .builder()
            .title("Tauri")
            .body("Tauri is awesome")
            .show()
            .unwrap();


        Ok(())
    })
    .run(tauri::generate_context!())
    .expect("error while running tauri application");
```

### Actions

> **Mobile Only**
> 
> The Actions API is only available on mobile platforms.

Actions add interactive buttons and inputs to notifications. Use them to create a responsive experience for your users.

#### Register Action Types

Register action types to define interactive elements:

```javascript
import { registerActionTypes } from '@tauri-apps/plugin-notification';


await registerActionTypes([
  {
    id: 'messages',
    actions: [
      {
        id: 'reply',
        title: 'Reply',
        input: true,
        inputButtonTitle: 'Send',
        inputPlaceholder: 'Type your reply...',
      },
      {
        id: 'mark-read',
        title: 'Mark as Read',
        foreground: false,
      },
    ],
  },
]);
```

#### Action Properties

| Property | Description |
| --- | --- |
| `id` | Unique identifier for the action |
| `title` | Display text for the action button |
| `requiresAuthentication` | Requires device authentication |
| `foreground` | Brings app to foreground when triggered |
| `destructive` | Shows action in red on iOS |
| `input` | Enables text input |
| `inputButtonTitle` | Text for input submit button |
| `inputPlaceholder` | Placeholder text for input field |

#### Listen for Actions

Listen to user interactions with notification actions:

```javascript
import { onAction } from '@tauri-apps/plugin-notification';


await onAction((notification) => {
  console.log('Action performed:', notification);
});
```

### Attachments

Attachments add media content to notifications. Support varies by platform.

```javascript
import { sendNotification } from '@tauri-apps/plugin-notification';


sendNotification({
  title: 'New Image',
  body: 'Check out this picture',
  attachments: [
    {
      id: 'image-1',
      url: 'asset:///notification-image.jpg',
    },
  ],
});
```

#### Attachment Properties

| Property | Description |
| --- | --- |
| `id` | Unique identifier |
| `url` | Content URL using asset:// or file:// protocol |

Note: Test attachments on your target platforms to ensure compatibility.

### Channels

Channels organize notifications into categories with different behaviors. While primarily used on Android, they provide a consistent API across platforms.

#### Create a Channel

```javascript
import {
  createChannel,
  Importance,
  Visibility,
} from '@tauri-apps/plugin-notification';


await createChannel({
  id: 'messages',
  name: 'Messages',
  description: 'Notifications for new messages',
  importance: Importance.High,
  visibility: Visibility.Private,
  lights: true,
  lightColor: '#ff0000',
  vibration: true,
  sound: 'notification_sound',
});
```

#### Channel Properties

| Property | Description |
| --- | --- |
| `id` | Unique identifier |
| `name` | Display name |
| `description` | Purpose description |
| `importance` | Priority level (None, Min, Low, Default, High) |
| `visibility` | Privacy setting (Secret, Private, Public) |
| `lights` | Enable notification LED (Android) |
| `lightColor` | LED color (Android) |
| `vibration` | Enable vibrations |
| `sound` | Custom sound filename |

#### Managing Channels

List existing channels:

```javascript
import { channels } from '@tauri-apps/plugin-notification';


const existingChannels = await channels();
```

Remove a channel:

```javascript
import { removeChannel } from '@tauri-apps/plugin-notification';


await removeChannel('messages');
```

#### Using Channels

Send a notification using a channel:

```javascript
import { sendNotification } from '@tauri-apps/plugin-notification';


sendNotification({
  title: 'New Message',
  body: 'You have a new message',
  channelId: 'messages',
});
```

Note: Create channels before sending notifications that reference them. Invalid channel IDs prevent notifications from displaying.

## Security Considerations

Aside from normal sanitization procedures of user input there are currently no known security considerations.

## [Default Permission](https://v2.tauri.app/plugin/notification/#default-permission)

This permission set configures which notification features are by default exposed.

#### [Granted Permissions](https://v2.tauri.app/plugin/notification/#granted-permissions)

It allows all notification related features.

#### This default permission set includes the following:

-   `allow-is-permission-granted`
-   `allow-request-permission`
-   `allow-notify`
-   `allow-register-action-types`
-   `allow-register-listener`
-   `allow-cancel`
-   `allow-get-pending`
-   `allow-remove-active`
-   `allow-get-active`
-   `allow-check-permissions`
-   `allow-show`
-   `allow-batch`
-   `allow-list-channels`
-   `allow-delete-channel`
-   `allow-create-channel`
-   `allow-permission-state`

## Permission Table

| Identifier | Description |
| --- | --- |
| `notification:allow-batch` | Enables the batch command without any pre-configured scope. |
| `notification:deny-batch` | Denies the batch command without any pre-configured scope. |
| `notification:allow-cancel` | Enables the cancel command without any pre-configured scope. |
| `notification:deny-cancel` | Denies the cancel command without any pre-configured scope. |
| `notification:allow-check-permissions` | Enables the check\_permissions command without any pre-configured scope. |
| `notification:deny-check-permissions` | Denies the check\_permissions command without any pre-configured scope. |
| `notification:allow-create-channel` | Enables the create\_channel command without any pre-configured scope. |
| `notification:deny-create-channel` | Denies the create\_channel command without any pre-configured scope. |
| `notification:allow-delete-channel` | Enables the delete\_channel command without any pre-configured scope. |
| `notification:deny-delete-channel` | Denies the delete\_channel command without any pre-configured scope. |
| `notification:allow-get-active` | Enables the get\_active command without any pre-configured scope. |
| `notification:deny-get-active` | Denies the get\_active command without any pre-configured scope. |
| `notification:allow-get-pending` | Enables the get\_pending command without any pre-configured scope. |
| `notification:deny-get-pending` | Denies the get\_pending command without any pre-configured scope. |
| `notification:allow-is-permission-granted` | Enables the is\_permission\_granted command without any pre-configured scope. |
| `notification:deny-is-permission-granted` | Denies the is\_permission\_granted command without any pre-configured scope. |
| `notification:allow-list-channels` | Enables the list\_channels command without any pre-configured scope. |
| `notification:deny-list-channels` | Denies the list\_channels command without any pre-configured scope. |
| `notification:allow-notify` | Enables the notify command without any pre-configured scope. |
| `notification:deny-notify` | Denies the notify command without any pre-configured scope. |
| `notification:allow-permission-state` | Enables the permission\_state command without any pre-configured scope. |
| `notification:deny-permission-state` | Denies the permission\_state command without any pre-configured scope. |
| `notification:allow-register-action-types` | Enables the register\_action\_types command without any pre-configured scope. |
| `notification:deny-register-action-types` | Denies the register\_action\_types command without any pre-configured scope. |
| `notification:allow-register-listener` | Enables the register\_listener command without any pre-configured scope. |
| `notification:deny-register-listener` | Denies the register\_listener command without any pre-configured scope. |
| `notification:allow-remove-active` | Enables the remove\_active command without any pre-configured scope. |
| `notification:deny-remove-active` | Denies the remove\_active command without any pre-configured scope. |
| `notification:allow-request-permission` | Enables the request\_permission command without any pre-configured scope. |
| `notification:deny-request-permission` | Denies the request\_permission command without any pre-configured scope. |
| `notification:allow-show` | Enables the show command without any pre-configured scope. |
| `notification:deny-show` | Denies the show command without any pre-configured scope. |
