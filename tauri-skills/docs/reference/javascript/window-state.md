# @tauri-apps/plugin-window-state

Source: https://v2.tauri.app/reference/javascript/window-state/

## Enumerations

### StateFlags

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/window-state/guest-js/index.ts#L8](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/window-state/guest-js/index.ts#L8)

#### Enumeration Members

##### ALL

```ts
ALL: 63;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/window-state/guest-js/index.ts#L15](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/window-state/guest-js/index.ts#L15)

##### DECORATIONS

```ts
DECORATIONS: 16;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/window-state/guest-js/index.ts#L13](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/window-state/guest-js/index.ts#L13)

##### FULLSCREEN

```ts
FULLSCREEN: 32;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/window-state/guest-js/index.ts#L14](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/window-state/guest-js/index.ts#L14)

##### MAXIMIZED

```ts
MAXIMIZED: 4;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/window-state/guest-js/index.ts#L11](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/window-state/guest-js/index.ts#L11)

##### POSITION

```ts
POSITION: 2;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/window-state/guest-js/index.ts#L10](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/window-state/guest-js/index.ts#L10)

##### SIZE

```ts
SIZE: 1;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/window-state/guest-js/index.ts#L9](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/window-state/guest-js/index.ts#L9)

##### VISIBLE

```ts
VISIBLE: 8;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/window-state/guest-js/index.ts#L12](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/window-state/guest-js/index.ts#L12)

## Functions

### filename()

```ts
function filename(): Promise<string>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/window-state/guest-js/index.ts#L44](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/window-state/guest-js/index.ts#L44)

Get the name of the file used to store window state.

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`string`\>

* * *

### restoreState()

```ts
function restoreState(label, flags?): Promise<void>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/window-state/guest-js/index.ts#L28](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/window-state/guest-js/index.ts#L28)

Restore the state for the specified window from disk.

#### Parameters

| Parameter | Type |
| --- | --- |
| `label` | `string` |
| `flags?` | [`StateFlags`](https://v2.tauri.app/reference/javascript/window-state/#stateflags) |

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`void`\>

* * *

### restoreStateCurrent()

```ts
function restoreStateCurrent(flags?): Promise<void>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/window-state/guest-js/index.ts#L38](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/window-state/guest-js/index.ts#L38)

Restore the state for the current window from disk.

#### Parameters

| Parameter | Type |
| --- | --- |
| `flags?` | [`StateFlags`](https://v2.tauri.app/reference/javascript/window-state/#stateflags) |

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`void`\>

* * *

### saveWindowState()

```ts
function saveWindowState(flags?): Promise<void>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/window-state/guest-js/index.ts#L21](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/window-state/guest-js/index.ts#L21)

Save the state of all open windows to disk.

#### Parameters

| Parameter | Type |
| --- | --- |
| `flags?` | [`StateFlags`](https://v2.tauri.app/reference/javascript/window-state/#stateflags) |

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`void`\>
