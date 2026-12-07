# @tauri-apps/plugin-process

Source: https://v2.tauri.app/reference/javascript/process/

Perform operations on the current process.

## Functions

### exit()

```ts
function exit(code?): Promise<void>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/process/guest-js/index.ts#L25](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/process/guest-js/index.ts#L25)

Exits immediately with the given `exitCode`.

#### Parameters

| Parameter | Type | Default value | Description |
| --- | --- | --- | --- |
| `code` | `number` | `0` | The exit code to use. |

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`void`\>

A promise indicating the success or failure of the operation.

#### Example

```typescript
import { exit } from '@tauri-apps/plugin-process';
await exit(1);
```

#### Since

2.0.0

* * *

### relaunch()

```ts
function relaunch(): Promise<void>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/process/guest-js/index.ts#L41](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/process/guest-js/index.ts#L41)

Exits the current instance of the app then relaunches it.

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`void`\>

A promise indicating the success or failure of the operation.

#### Example

```typescript
import { relaunch } from '@tauri-apps/plugin-process';
await relaunch();
```

#### Since

2.0.0
