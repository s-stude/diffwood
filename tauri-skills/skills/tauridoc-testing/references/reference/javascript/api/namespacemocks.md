# mocks

Source: https://v2.tauri.app/reference/javascript/api/namespacemocks/

Test helpers that stand in for the Tauri backend.

Importing any other module of this package in a plain Node/browser test environment fails, because there is no `window.__TAURI_INTERNALS__` to talk to. The functions here install a fake one: [`mockIPC`](https://v2.tauri.app/reference/javascript/api/namespacemocks/#mockipc) intercepts `invoke` calls, [`mockWindows`](https://v2.tauri.app/reference/javascript/api/namespacemocks/#mockwindows) makes the window/webview APIs believe a set of windows exists, and [`mockConvertFileSrc`](https://v2.tauri.app/reference/javascript/api/namespacemocks/#mockconvertfilesrc) makes `convertFileSrc` return the URL shape of a given platform.

Call [`clearMocks`](https://v2.tauri.app/reference/javascript/api/namespacemocks/#clearmocks) after each test when your runner reuses the same `window` object between tests.

## Example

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

This package is also accessible with `window.__TAURI__.mocks` when [`app.withGlobalTauri`](https://v2.tauri.app/reference/config/#withglobaltauri) in `tauri.conf.json` is set to `true`.

## Interfaces

### MockIPCOptions

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/mocks.ts#L62](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/mocks.ts#L62)

Options for `mockIPC`.

# Options

`shouldMockEvents`: If true, the `listen` and `emit` functions will be mocked, allowing you to test event handling without a real backend. **This will consume any events emitted with the `plugin:event` prefix.**

#### Since

2.7.0

#### Properties

| Property | Type | Defined in |
| --- | --- | --- |
| `shouldMockEvents?` | `boolean` | **Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/mocks.ts#L63](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/mocks.ts#L63) |

## Functions

### clearMocks()

```ts
function clearMocks(): void;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/mocks.ts#L355](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/mocks.ts#L355)

Clears mocked functions/data injected by the other functions in this module. When using a test runner that doesn’t provide a fresh window object for each test, calling this function will reset tauri specific properties.

# Example

```js
import { mockWindows, clearMocks } from "@tauri-apps/api/mocks"


afterEach(() => {
   clearMocks()
})


test("mocked windows", () => {
   mockWindows("main", "second", "third");


   expect(window.__TAURI_INTERNALS__).toHaveProperty("metadata")
})


test("no mocked windows", () => {
   expect(window.__TAURI_INTERNALS__).not.toHaveProperty("metadata")
})
```

#### Returns

`void`

#### Since

1.0.0

* * *

### mockConvertFileSrc()

```ts
function mockConvertFileSrc(osName): void;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/mocks.ts#L316](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/mocks.ts#L316)

Mock `convertFileSrc` function

#### Parameters

| Parameter | Type | Description |
| --- | --- | --- |
| `osName` | `string` | The operating system to mock, can be one of linux, macos, or windows |

#### Returns

`void`

#### Example

```js
import { mockConvertFileSrc } from "@tauri-apps/api/mocks";
import { convertFileSrc } from "@tauri-apps/api/core";


mockConvertFileSrc("windows")


const url = convertFileSrc("C:\\Users\\user\\file.txt")
```

#### Since

1.6.0

* * *

### mockIPC()

```ts
function mockIPC(cb, options?): void;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/mocks.ts#L143](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/mocks.ts#L143)

Intercepts all IPC requests with the given mock handler.

This function can be used when testing tauri frontend applications or when running the frontend in a Node.js context during static site generation.

# Examples

Testing setup using Vitest:

```ts
import { mockIPC, clearMocks } from "@tauri-apps/api/mocks"
import { invoke } from "@tauri-apps/api/core"


afterEach(() => {
   clearMocks()
})


test("mocked command", () => {
 mockIPC((cmd, payload) => {
  switch (cmd) {
    case "add":
      return (payload.a as number) + (payload.b as number);
    default:
      break;
    }
 });


 expect(invoke('add', { a: 12, b: 15 })).resolves.toBe(27);
})
```

The callback function can also return a Promise:

```js
import { mockIPC, clearMocks } from "@tauri-apps/api/mocks"
import { invoke } from "@tauri-apps/api/core"


afterEach(() => {
   clearMocks()
})


test("mocked command", () => {
 mockIPC((cmd, payload) => {
  if(cmd === "get_data") {
   return fetch("https://example.com/data.json")
     .then((response) => response.json())
  }
 });


 expect(invoke('get_data')).resolves.toBe({ foo: 'bar' });
})
```

`listen` can also be mocked with direct calls to the `emit` function. This functionality is opt-in via the `shouldMockEvents` option:

```js
import { mockIPC, clearMocks } from "@tauri-apps/api/mocks"
import { emit, listen } from "@tauri-apps/api/event"


afterEach(() => {
   clearMocks()
})


test("mocked event", () => {
 mockIPC(() => {}, { shouldMockEvents: true }); // enable event mocking


 const eventHandler = vi.fn();
 listen('test-event', eventHandler); // typically in component setup or similar


 emit('test-event', { foo: 'bar' });
 expect(eventHandler).toHaveBeenCalledWith({
   event: 'test-event',
   payload: { foo: 'bar' }
 });
})
```

`emitTo` is currently **not** supported by this mock implementation.

#### Parameters

| Parameter | Type |
| --- | --- |
| `cb` | (`cmd`, `payload?`) => `unknown` |
| `options?` | [`MockIPCOptions`](https://v2.tauri.app/reference/javascript/api/namespacemocks/#mockipcoptions) |

#### Returns

`void`

#### Since

1.0.0

* * *

### mockWindows()

```ts
function mockWindows(current, ..._additionalWindows): void;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/mocks.ts#L287](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/mocks.ts#L287)

Mocks one or many window labels. In non-tauri context it is required to call this function _before_ using the `@tauri-apps/api/window` module.

This function only mocks the _presence_ of windows, window properties (e.g. width and height) can be mocked like regular IPC calls using the `mockIPC` function.

# Examples

```js
import { mockWindows } from "@tauri-apps/api/mocks";
import { getCurrentWindow } from "@tauri-apps/api/window";


mockWindows("main", "second", "third");


const win = getCurrentWindow();


win.label // "main"
```

```js
import { mockWindows } from "@tauri-apps/api/mocks";


mockWindows("main", "second", "third");


mockIPC((cmd, args) => {
 if (cmd === "plugin:event|emit") {
   console.log('emit event', args?.event, args?.payload);
 }
});


const { emit } = await import("@tauri-apps/api/event");
await emit('loaded'); // this will cause the mocked IPC handler to log to the console.
```

#### Parameters

| Parameter | Type | Description |
| --- | --- | --- |
| `current` | `string` | Label of window this JavaScript context is running in. |
| …`_additionalWindows` | `string`\[\] | \- |

#### Returns

`void`

#### Since

1.0.0
