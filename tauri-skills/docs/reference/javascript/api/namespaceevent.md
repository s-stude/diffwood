# event

Source: https://v2.tauri.app/reference/javascript/api/namespaceevent/

The event system allows you to emit events to the backend and listen to events from it.

This package is also accessible with `window.__TAURI__.event` when [`app.withGlobalTauri`](https://v2.tauri.app/reference/config/#withglobaltauri) in `tauri.conf.json` is set to `true`.

## Remarks

All commands used by this module (`core:event:allow-listen`, `allow-unlisten`, `allow-emit` and `allow-emit-to`) are part of the `core:event:default` permission set, which is enabled by default, so no extra capability configuration is needed.

## Enumerations

### TauriEvent

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/event.ts#L91](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/event.ts#L91)

The built-in event names emitted by Tauri itself.

These are the raw names behind the `on*` helpers of the `Window` and `Webview` classes (e.g. `Window.onResized` listens to [`TauriEvent.WINDOW_RESIZED`](https://v2.tauri.app/reference/javascript/api/namespaceevent/#window_resized)). Prefer those helpers when one exists, since they also decode the payload into the matching class (`PhysicalSize`, `PhysicalPosition`, …).

#### Example

```typescript
import { listen, TauriEvent } from '@tauri-apps/api/event';
const unlisten = await listen(TauriEvent.WINDOW_DESTROYED, (event) => {
  console.log('a window was destroyed', event.payload);
});
```

#### Since

1.1.0

#### Enumeration Members

##### DRAG\_DROP

```ts
DRAG_DROP: "tauri://drag-drop";
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/event.ts#L141](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/event.ts#L141)

The user dropped files onto a webview. See `Webview.onDragDropEvent`.

##### DRAG\_ENTER

```ts
DRAG_ENTER: "tauri://drag-enter";
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/event.ts#L137](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/event.ts#L137)

The user dragged files onto a webview. See `Webview.onDragDropEvent`.

##### DRAG\_LEAVE

```ts
DRAG_LEAVE: "tauri://drag-leave";
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/event.ts#L143](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/event.ts#L143)

The drag operation left the webview or was cancelled. See `Webview.onDragDropEvent`.

##### DRAG\_OVER

```ts
DRAG_OVER: "tauri://drag-over";
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/event.ts#L139](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/event.ts#L139)

The user is moving dragged files over a webview. See `Webview.onDragDropEvent`.

##### WEBVIEW\_CREATED

```ts
WEBVIEW_CREATED: "tauri://webview-created";
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/event.ts#L135](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/event.ts#L135)

A new webview was created.

##### WINDOW\_BLUR

```ts
WINDOW_BLUR: "tauri://blur";
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/event.ts#L106](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/event.ts#L106)

A window lost focus. See `Window.onFocusChanged`.

##### WINDOW\_CLOSE\_REQUESTED

```ts
WINDOW_CLOSE_REQUESTED: "tauri://close-requested";
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/event.ts#L100](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/event.ts#L100)

The user requested a window to be closed (e.g. clicked the close button). See `Window.onCloseRequested`, which also handles preventing the close.

##### WINDOW\_CREATED

```ts
WINDOW_CREATED: "tauri://window-created";
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/event.ts#L115](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/event.ts#L115)

A new window was created.

##### WINDOW\_DESTROYED

```ts
WINDOW_DESTROYED: "tauri://destroyed";
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/event.ts#L102](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/event.ts#L102)

A window was destroyed, i.e. it is gone and its label can be reused.

##### WINDOW\_FOCUS

```ts
WINDOW_FOCUS: "tauri://focus";
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/event.ts#L104](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/event.ts#L104)

A window gained focus. See `Window.onFocusChanged`.

##### WINDOW\_MOVED

```ts
WINDOW_MOVED: "tauri://move";
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/event.ts#L95](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/event.ts#L95)

A window was moved. Payload: the new outer position, in physical pixels. See `Window.onMoved`.

##### WINDOW\_RESIZED

```ts
WINDOW_RESIZED: "tauri://resize";
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/event.ts#L93](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/event.ts#L93)

A window was resized. Payload: the new inner size, in physical pixels. See `Window.onResized`.

##### WINDOW\_RESUMED

```ts
WINDOW_RESUMED: "tauri://resumed";
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/event.ts#L133](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/event.ts#L133)

The window’s event loop was resumed after being suspended.

Platform-specific

-   **Android:** emitted when the activity is resumed.
-   **Other platforms:** never emitted.

##### WINDOW\_SCALE\_FACTOR\_CHANGED

```ts
WINDOW_SCALE_FACTOR_CHANGED: "tauri://scale-change";
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/event.ts#L111](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/event.ts#L111)

The scale factor of the monitor a window is on changed, or the window moved to a monitor with a different scale factor. See `Window.onScaleChanged`.

##### WINDOW\_SUSPENDED

```ts
WINDOW_SUSPENDED: "tauri://suspended";
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/event.ts#L124](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/event.ts#L124)

The window’s event loop was suspended.

Platform-specific

-   **Android:** emitted when the activity is paused.
-   **Other platforms:** never emitted.

##### WINDOW\_THEME\_CHANGED

```ts
WINDOW_THEME_CHANGED: "tauri://theme-changed";
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/event.ts#L113](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/event.ts#L113)

The system or window theme changed. See `Window.onThemeChanged`.

## Interfaces

### Event

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/event.ts#L47](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/event.ts#L47)

#### Type Parameters

| Type Parameter |
| --- |
| `T` |

#### Properties

| Property | Type | Description | Defined in |
| --- | --- | --- | --- |
| `event` | [`EventName`](https://v2.tauri.app/reference/javascript/api/namespaceevent/#eventname) | Event name | **Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/event.ts#L49](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/event.ts#L49) |
| `id` | `number` | Event identifier used to unlisten | **Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/event.ts#L51](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/event.ts#L51) |
| `payload` | `T` | Event payload | **Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/event.ts#L53](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/event.ts#L53) |

* * *

### Options

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/event.ts#L63](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/event.ts#L63)

#### Properties

| Property | Type | Description | Defined in |
| --- | --- | --- | --- |
| `target?` | \| `string` \| [`EventTarget`](https://v2.tauri.app/reference/javascript/api/namespaceevent/#eventtarget) | The event target to listen to, defaults to `{ kind: 'Any' }`, see [EventTarget](https://v2.tauri.app/reference/javascript/api/namespaceevent/#eventtarget). If a string is provided, it is used as the label of an `AnyLabel` target, i.e. `{ kind: 'AnyLabel', label: <the string> }`. | **Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/event.ts#L70](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/event.ts#L70) |

## Type Aliases

### EventCallback

```ts
type EventCallback<T> = (event) => void;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/event.ts#L56](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/event.ts#L56)

#### Type Parameters

| Type Parameter |
| --- |
| `T` |

#### Parameters

| Parameter | Type |
| --- | --- |
| `event` | [`Event`](https://v2.tauri.app/reference/javascript/api/namespaceevent/#event)<`T`\> |

#### Returns

`void`

* * *

### EventName

```ts
type EventName =
  | `${TauriEvent}`
| string & Record<never, never>;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/event.ts#L61](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/event.ts#L61)

* * *

### EventTarget

```ts
type EventTarget =
  | {
  kind: "Any";
}
  | {
  kind: "AnyLabel";
  label: string;
}
  | {
  kind: "App";
}
  | {
  kind: "Window";
  label: string;
}
  | {
  kind: "Webview";
  label: string;
}
  | {
  kind: "WebviewWindow";
  label: string;
};
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/event.ts#L39](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/event.ts#L39)

The target of an event, used to filter which listeners receive it and which listeners a given emit reaches.

-   `Any`: matches every target (the default).
-   `AnyLabel`: matches any window, webview or webview window with the given label.
-   `App`: the application itself, i.e. listeners registered with `app.listen` on the Rust side.
-   `Window` / `Webview` / `WebviewWindow`: the specific target with that label.

#### Since

2.0.0

* * *

### UnlistenFn

```ts
type UnlistenFn = () => void;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/event.ts#L59](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/event.ts#L59)

#### Returns

`void`

## Functions

### emit()

```ts
function emit<T>(event, payload?): Promise<void>;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/event.ts#L267](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/event.ts#L267)

Emits an event to all [targets](https://v2.tauri.app/reference/javascript/api/namespaceevent/#eventtarget).

#### Type Parameters

| Type Parameter |
| --- |
| `T` |

#### Parameters

| Parameter | Type | Description |
| --- | --- | --- |
| `event` | `string` | Event name. Must include only alphanumeric characters, `-`, `/`, `:` and `_`. |
| `payload?` | `T` | Event payload. |

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`void`\>

#### Example

```typescript
import { emit } from '@tauri-apps/api/event';
await emit('frontend-loaded', { loggedIn: true, token: 'authToken' });
```

#### Since

1.0.0

* * *

### emitTo()

```ts
function emitTo<T>(
   target,
   event,
   payload?
): Promise<void>;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/event.ts#L289](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/event.ts#L289)

Emits an event to all [targets](https://v2.tauri.app/reference/javascript/api/namespaceevent/#eventtarget) matching the given target.

#### Type Parameters

| Type Parameter |
| --- |
| `T` |

#### Parameters

| Parameter | Type | Description |
| --- | --- | --- |
| `target` | \| `string` \| [`EventTarget`](https://v2.tauri.app/reference/javascript/api/namespaceevent/#eventtarget) | Label of the target Window/Webview/WebviewWindow or raw [EventTarget](https://v2.tauri.app/reference/javascript/api/namespaceevent/#eventtarget) object. |
| `event` | `string` | Event name. Must include only alphanumeric characters, `-`, `/`, `:` and `_`. |
| `payload?` | `T` | Event payload. |

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`void`\>

#### Example

```typescript
import { emitTo } from '@tauri-apps/api/event';
await emitTo('main', 'frontend-loaded', { loggedIn: true, token: 'authToken' });
```

#### Since

2.0.0

* * *

### listen()

```ts
function listen<T>(
   event,
   handler,
   options?
): Promise<UnlistenFn>;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/event.ts#L190](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/event.ts#L190)

Listen to an emitted event to any [target](https://v2.tauri.app/reference/javascript/api/namespaceevent/#eventtarget).

#### Type Parameters

| Type Parameter |
| --- |
| `T` |

#### Parameters

| Parameter | Type | Description |
| --- | --- | --- |
| `event` | [`EventName`](https://v2.tauri.app/reference/javascript/api/namespaceevent/#eventname) | Event name. Must include only alphanumeric characters, `-`, `/`, `:` and `_`. |
| `handler` | [`EventCallback`](https://v2.tauri.app/reference/javascript/api/namespaceevent/#eventcallback)<`T`\> | Event handler callback. |
| `options?` | [`Options`](https://v2.tauri.app/reference/javascript/api/namespaceevent/#options) | Event listening options. |

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<[`UnlistenFn`](https://v2.tauri.app/reference/javascript/api/namespaceevent/#unlistenfn)\>

A promise resolving to a function to unlisten to the event.

#### Example

```typescript
import { listen } from '@tauri-apps/api/event';
const unlisten = await listen<string>('error', (event) => {
  console.log(`Got error, payload: ${event.payload}`);
});


// call unlisten when your handler goes out of scope e.g. the component is unmounted
unlisten();
```

#### Remarks

Listeners bound to a window or webview are removed automatically when that window or webview is destroyed, so you do not need to unlisten just to avoid leaking across a window close. You should still call the returned function when the listener’s own scope ends — for example on page navigation or when a component unmounts — otherwise the handler keeps running for the lifetime of the webview.

#### Since

1.0.0

* * *

### once()

```ts
function once<T>(
   event,
   handler,
   options?
): Promise<UnlistenFn>;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/event.ts#L238](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/event.ts#L238)

Listens once to an emitted event to any [target](https://v2.tauri.app/reference/javascript/api/namespaceevent/#eventtarget).

#### Type Parameters

| Type Parameter |
| --- |
| `T` |

#### Parameters

| Parameter | Type | Description |
| --- | --- | --- |
| `event` | [`EventName`](https://v2.tauri.app/reference/javascript/api/namespaceevent/#eventname) | Event name. Must include only alphanumeric characters, `-`, `/`, `:` and `_`. |
| `handler` | [`EventCallback`](https://v2.tauri.app/reference/javascript/api/namespaceevent/#eventcallback)<`T`\> | Event handler callback. |
| `options?` | [`Options`](https://v2.tauri.app/reference/javascript/api/namespaceevent/#options) | Event listening options. |

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<[`UnlistenFn`](https://v2.tauri.app/reference/javascript/api/namespaceevent/#unlistenfn)\>

A promise resolving to a function to unlisten to the event.

#### Example

```typescript
import { once } from '@tauri-apps/api/event';
interface LoadedPayload {
  loggedIn: boolean,
  token: string
}
const unlisten = await once<LoadedPayload>('loaded', (event) => {
  console.log(`App is loaded, loggedIn: ${event.payload.loggedIn}, token: ${event.payload.token}`);
});


// call unlisten when your handler goes out of scope e.g. the component is unmounted
unlisten();
```

#### Remarks

The listener removes itself after the first event, and listeners bound to a window or webview are also removed automatically when that target is destroyed. Still call the returned function when the listener’s own scope ends before the event arrives — for example on page navigation or component unmount.

#### Since

1.0.0
