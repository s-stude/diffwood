# @tauri-apps/plugin-positioner

Source: https://v2.tauri.app/reference/javascript/positioner/

## Enumerations

### Position

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/positioner/guest-js/index.ts#L12](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/positioner/guest-js/index.ts#L12)

Well known window positions.

#### Enumeration Members

##### BottomCenter

```ts
BottomCenter: 5;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/positioner/guest-js/index.ts#L18](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/positioner/guest-js/index.ts#L18)

##### BottomLeft

```ts
BottomLeft: 2;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/positioner/guest-js/index.ts#L15](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/positioner/guest-js/index.ts#L15)

##### BottomRight

```ts
BottomRight: 3;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/positioner/guest-js/index.ts#L16](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/positioner/guest-js/index.ts#L16)

##### Center

```ts
Center: 8;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/positioner/guest-js/index.ts#L21](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/positioner/guest-js/index.ts#L21)

##### LeftCenter

```ts
LeftCenter: 6;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/positioner/guest-js/index.ts#L19](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/positioner/guest-js/index.ts#L19)

##### RightCenter

```ts
RightCenter: 7;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/positioner/guest-js/index.ts#L20](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/positioner/guest-js/index.ts#L20)

##### TopCenter

```ts
TopCenter: 4;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/positioner/guest-js/index.ts#L17](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/positioner/guest-js/index.ts#L17)

##### TopLeft

```ts
TopLeft: 0;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/positioner/guest-js/index.ts#L13](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/positioner/guest-js/index.ts#L13)

##### TopRight

```ts
TopRight: 1;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/positioner/guest-js/index.ts#L14](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/positioner/guest-js/index.ts#L14)

##### TrayBottomCenter

```ts
TrayBottomCenter: 14;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/positioner/guest-js/index.ts#L27](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/positioner/guest-js/index.ts#L27)

##### TrayBottomLeft

```ts
TrayBottomLeft: 10;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/positioner/guest-js/index.ts#L23](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/positioner/guest-js/index.ts#L23)

##### TrayBottomRight

```ts
TrayBottomRight: 12;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/positioner/guest-js/index.ts#L25](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/positioner/guest-js/index.ts#L25)

##### TrayCenter

```ts
TrayCenter: 13;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/positioner/guest-js/index.ts#L26](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/positioner/guest-js/index.ts#L26)

##### TrayLeft

```ts
TrayLeft: 9;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/positioner/guest-js/index.ts#L22](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/positioner/guest-js/index.ts#L22)

##### TrayRight

```ts
TrayRight: 11;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/positioner/guest-js/index.ts#L24](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/positioner/guest-js/index.ts#L24)

## Functions

### handleIconState()

```ts
function handleIconState(event): Promise<void>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/positioner/guest-js/index.ts#L55](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/positioner/guest-js/index.ts#L55)

#### Parameters

| Parameter | Type |
| --- | --- |
| `event` | `TrayIconEvent` |

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`void`\>

* * *

### moveWindow()

```ts
function moveWindow(to): Promise<void>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/positioner/guest-js/index.ts#L36](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/positioner/guest-js/index.ts#L36)

Moves the `Window` to the given [Position](https://v2.tauri.app/reference/javascript/positioner/#position) using `WindowExt.move_window()` All positions are relative to the **current** screen.

#### Parameters

| Parameter | Type | Description |
| --- | --- | --- |
| `to` | [`Position`](https://v2.tauri.app/reference/javascript/positioner/#position) | The [Position](https://v2.tauri.app/reference/javascript/positioner/#position) to move to. |

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`void`\>

* * *

### moveWindowConstrained()

```ts
function moveWindowConstrained(to): Promise<void>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/positioner/guest-js/index.ts#L49](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/positioner/guest-js/index.ts#L49)

Moves the `Window` to the given [Position](https://v2.tauri.app/reference/javascript/positioner/#position) using `WindowExt.move_window_constrained()`

This move operation constrains the window to the screen dimensions in case of tray-icon positions.

#### Parameters

| Parameter | Type | Description |
| --- | --- | --- |
| `to` | [`Position`](https://v2.tauri.app/reference/javascript/positioner/#position) | The (tray) [Position](https://v2.tauri.app/reference/javascript/positioner/#position) to move to. |

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`void`\>
