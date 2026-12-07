# @tauri-apps/plugin-global-shortcut

Source: https://v2.tauri.app/reference/javascript/global-shortcut/

Register global shortcuts.

## Interfaces

### ShortcutEvent

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/global-shortcut/guest-js/index.ts#L13](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/global-shortcut/guest-js/index.ts#L13)

#### Properties

| Property | Type | Defined in |
| --- | --- | --- |
| `id` | `number` | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/global-shortcut/guest-js/index.ts#L15](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/global-shortcut/guest-js/index.ts#L15) |
| `shortcut` | `string` | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/global-shortcut/guest-js/index.ts#L14](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/global-shortcut/guest-js/index.ts#L14) |
| `state` | `"Released"` \| `"Pressed"` | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/global-shortcut/guest-js/index.ts#L16](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/global-shortcut/guest-js/index.ts#L16) |

## Type Aliases

### ShortcutHandler

```ts
type ShortcutHandler = (event) => void;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/global-shortcut/guest-js/index.ts#L19](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/global-shortcut/guest-js/index.ts#L19)

#### Parameters

| Parameter | Type |
| --- | --- |
| `event` | [`ShortcutEvent`](https://v2.tauri.app/reference/javascript/global-shortcut/#shortcutevent) |

#### Returns

`void`

## Functions

### isRegistered()

```ts
function isRegistered(shortcut): Promise<boolean>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/global-shortcut/guest-js/index.ts#L117](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/global-shortcut/guest-js/index.ts#L117)

Determines whether the given shortcut is registered by this application or not.

If the shortcut is registered by another application, it will still return `false`.

#### Parameters

| Parameter | Type | Description |
| --- | --- | --- |
| `shortcut` | `string` | shortcut definition, modifiers and key separated by “+” e.g. CmdOrControl+Q |

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`boolean`\>

#### Example

```typescript
import { isRegistered } from '@tauri-apps/plugin-global-shortcut';
const isRegistered = await isRegistered('CommandOrControl+P');
```

#### Since

2.0.0

* * *

### register()

```ts
function register(shortcuts, handler): Promise<void>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/global-shortcut/guest-js/index.ts#L51](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/global-shortcut/guest-js/index.ts#L51)

Register a global shortcut or a list of shortcuts.

The handler is called when any of the registered shortcuts are pressed by the user.

If the shortcut is already taken by another application, the handler will not be triggered. Make sure the shortcut is as unique as possible while still taking user experience into consideration.

#### Parameters

| Parameter | Type | Description |
| --- | --- | --- |
| `shortcuts` | `string` \| `string`\[\] | \- |
| `handler` | [`ShortcutHandler`](https://v2.tauri.app/reference/javascript/global-shortcut/#shortcuthandler) | Shortcut handler callback - takes the triggered shortcut as argument |

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`void`\>

#### Example

```typescript
import { register } from '@tauri-apps/plugin-global-shortcut';


// register a single hotkey
await register('CommandOrControl+Shift+C', (event) => {
  if (event.state === "Pressed") {
      console.log('Shortcut triggered');
  }
});


// or register multiple hotkeys at once
await register(['CommandOrControl+Shift+C', 'Alt+A'], (event) => {
  console.log(`Shortcut ${event.shortcut} triggered`);
});
```

#### Since

2.0.0

* * *

### unregister()

```ts
function unregister(shortcuts): Promise<void>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/global-shortcut/guest-js/index.ts#L82](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/global-shortcut/guest-js/index.ts#L82)

Unregister a global shortcut or a list of shortcuts.

#### Parameters

| Parameter | Type |
| --- | --- |
| `shortcuts` | `string` \| `string`\[\] |

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`void`\>

#### Example

```typescript
import { unregister } from '@tauri-apps/plugin-global-shortcut';


// unregister a single hotkey
await unregister('CmdOrControl+Space');


// or unregister multiple hotkeys at the same time
await unregister(['CmdOrControl+Space', 'Alt+A']);
```

#### Since

2.0.0

* * *

### unregisterAll()

```ts
function unregisterAll(): Promise<void>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/global-shortcut/guest-js/index.ts#L98](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/global-shortcut/guest-js/index.ts#L98)

Unregister all global shortcuts.

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`void`\>

#### Example

```typescript
import { unregisterAll } from '@tauri-apps/plugin-global-shortcut';
await unregisterAll();
```

#### Since

2.0.0
