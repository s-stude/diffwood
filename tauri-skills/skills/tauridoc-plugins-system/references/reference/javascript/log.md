# @tauri-apps/plugin-log

Source: https://v2.tauri.app/reference/javascript/log/

## Enumerations

### LogLevel

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/log/guest-js/index.ts#L14](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/log/guest-js/index.ts#L14)

#### Enumeration Members

##### Debug

```ts
Debug: 2;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/log/guest-js/index.ts#L26](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/log/guest-js/index.ts#L26)

The “debug” level.

Designates lower priority information.

##### Error

```ts
Error: 5;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/log/guest-js/index.ts#L44](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/log/guest-js/index.ts#L44)

The “error” level.

Designates very serious errors.

##### Info

```ts
Info: 3;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/log/guest-js/index.ts#L32](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/log/guest-js/index.ts#L32)

The “info” level.

Designates useful information.

##### Trace

```ts
Trace: 1;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/log/guest-js/index.ts#L20](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/log/guest-js/index.ts#L20)

The “trace” level.

Designates very low priority, often extremely verbose, information.

##### Warn

```ts
Warn: 4;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/log/guest-js/index.ts#L38](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/log/guest-js/index.ts#L38)

The “warn” level.

Designates hazardous situations.

## Interfaces

### LogOptions

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/log/guest-js/index.ts#L8](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/log/guest-js/index.ts#L8)

#### Properties

| Property | Type | Defined in |
| --- | --- | --- |
| `file?` | `string` | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/log/guest-js/index.ts#L9](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/log/guest-js/index.ts#L9) |
| `keyValues?` | [`Record`](https://www.typescriptlang.org/docs/handbook/utility-types.html#recordkeys-type)<`string`, `string` \| `undefined`\> | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/log/guest-js/index.ts#L11](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/log/guest-js/index.ts#L11) |
| `line?` | `number` | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/log/guest-js/index.ts#L10](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/log/guest-js/index.ts#L10) |

## Functions

### attachConsole()

```ts
function attachConsole(): Promise<UnlistenFn>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/log/guest-js/index.ts#L277](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/log/guest-js/index.ts#L277)

Attaches a listener that writes log entries to the console as they come in.

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`UnlistenFn`\>

a function to cancel the listener.

* * *

### attachLogger()

```ts
function attachLogger(fn): Promise<UnlistenFn>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/log/guest-js/index.ts#L256](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/log/guest-js/index.ts#L256)

Attaches a listener for the log, and calls the passed function for each log entry.

#### Parameters

| Parameter | Type | Description |
| --- | --- | --- |
| `fn` | `LoggerFn` | \- |

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`UnlistenFn`\>

a function to cancel the listener.

* * *

### debug()

```ts
function debug(message, options?): Promise<void>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/log/guest-js/index.ts#L214](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/log/guest-js/index.ts#L214)

Logs a message at the debug level.

#### Parameters

| Parameter | Type | Description |
| --- | --- | --- |
| `message` | `string` | \# Examples `import { debug } from '@tauri-apps/plugin-log'; const pos = { x: 3.234, y: -1.223 }; debug(`New position: x: {pos.x}, y: {pos.y}`);` |
| `options?` | [`LogOptions`](https://v2.tauri.app/reference/javascript/log/#logoptions) | \- |

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`void`\>

* * *

### error()

```ts
function error(message, options?): Promise<void>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/log/guest-js/index.ts#L148](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/log/guest-js/index.ts#L148)

Logs a message at the error level.

#### Parameters

| Parameter | Type | Description |
| --- | --- | --- |
| `message` | `string` | \# Examples `import { error } from '@tauri-apps/plugin-log'; const err_info = "No connection"; const port = 22; error(`Error: ${err\_info} on port ${port}`);` |
| `options?` | [`LogOptions`](https://v2.tauri.app/reference/javascript/log/#logoptions) | \- |

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`void`\>

* * *

### info()

```ts
function info(message, options?): Promise<void>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/log/guest-js/index.ts#L192](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/log/guest-js/index.ts#L192)

Logs a message at the info level.

#### Parameters

| Parameter | Type | Description |
| --- | --- | --- |
| `message` | `string` | \# Examples `import { info } from '@tauri-apps/plugin-log'; const conn_info = { port: 40, speed: 3.20 }; info(`Connected to port {conn\_info.port} at {conn\_info.speed} Mb/s`);` |
| `options?` | [`LogOptions`](https://v2.tauri.app/reference/javascript/log/#logoptions) | \- |

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`void`\>

* * *

### trace()

```ts
function trace(message, options?): Promise<void>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/log/guest-js/index.ts#L236](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/log/guest-js/index.ts#L236)

Logs a message at the trace level.

#### Parameters

| Parameter | Type | Description |
| --- | --- | --- |
| `message` | `string` | \# Examples `import { trace } from '@tauri-apps/plugin-log'; let pos = { x: 3.234, y: -1.223 }; trace(`Position is: x: {pos.x}, y: {pos.y}`);` |
| `options?` | [`LogOptions`](https://v2.tauri.app/reference/javascript/log/#logoptions) | \- |

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`void`\>

* * *

### warn()

```ts
function warn(message, options?): Promise<void>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/log/guest-js/index.ts#L170](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/log/guest-js/index.ts#L170)

Logs a message at the warn level.

#### Parameters

| Parameter | Type | Description |
| --- | --- | --- |
| `message` | `string` | \# Examples `import { warn } from '@tauri-apps/plugin-log'; const warn_description = "Invalid Input"; warn(`Warning! {warn\_description}!`);` |
| `options?` | [`LogOptions`](https://v2.tauri.app/reference/javascript/log/#logoptions) | \- |

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`void`\>
