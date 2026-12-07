# @tauri-apps/plugin-shell

Source: https://v2.tauri.app/reference/javascript/shell/

Access the system shell. Allows you to spawn child processes and manage files and URLs using their default application.

## Security

This API has a scope configuration that forces you to restrict the programs and arguments that can be used.

### Restricting access to the [\`open\`](https://v2.tauri.app/reference/javascript/shell/#open) API

On the configuration object, `open: true` means that the [open](https://v2.tauri.app/reference/javascript/shell/#open) API can be used with any URL, as the argument is validated with the `^((mailto:\w+)|(tel:\w+)|(https?://\w+)).+` regex. You can change that regex by changing the boolean value to a string, e.g. `open: ^https://github.com/`.

### Restricting access to the [\`Command\`](https://v2.tauri.app/reference/javascript/shell/#command) APIs

The plugin permissions object has a `scope` field that defines an array of CLIs that can be used. Each CLI is a configuration object `{ name: string, cmd: string, sidecar?: bool, args?: boolean | Arg[] }`.

-   `name`: the unique identifier of the command, passed to the [Command.create function](https://v2.tauri.app/reference/javascript/shell/#create). If it’s a sidecar, this must be the value defined on `tauri.conf.json > bundle > externalBin`.
-   `cmd`: the program that is executed on this configuration. If it’s a sidecar, this value is ignored.
-   `sidecar`: whether the object configures a sidecar or a system program.
-   `args`: the arguments that can be passed to the program. By default no arguments are allowed.
    -   `true` means that any argument list is allowed.
    -   `false` means that no arguments are allowed.
    -   otherwise an array can be configured. Each item is either a string representing the fixed argument value or a `{ validator: string }` that defines a regex validating the argument value.

#### Example scope configuration

CLI: `git commit -m "the commit message"`

Capability:

```json
{
  "permissions": [
    {
      "identifier": "shell:allow-execute",
      "allow": [
        {
          "name": "run-git-commit",
          "cmd": "git",
          "args": ["commit", "-m", { "validator": "\\S+" }]
        }
      ]
    }
  ]
}
```

Usage:

```typescript
import { Command } from '@tauri-apps/plugin-shell'
Command.create('run-git-commit', ['commit', '-m', 'the commit message'])
```

Trying to execute any API with a program not configured on the scope results in a promise rejection due to denied access.

## Classes

### Child

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L297](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L297)

#### Since

2.0.0

#### Constructors

##### Constructor

```ts
new Child(pid): Child;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L301](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L301)

###### Parameters

| Parameter | Type |
| --- | --- |
| `pid` | `number` |

###### Returns

[`Child`](https://v2.tauri.app/reference/javascript/shell/#child)

#### Properties

| Property | Type | Description | Defined in |
| --- | --- | --- | --- |
| `pid` | `number` | The child process `pid`. | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L299](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L299) |

#### Methods

##### kill()

```ts
kill(): Promise<void>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L336](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L336)

Kills the child process.

###### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`void`\>

A promise indicating the success or failure of the operation.

###### Since

2.0.0

##### write()

```ts
write(data): Promise<void>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L322](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L322)

Writes `data` to the `stdin`.

###### Parameters

| Parameter | Type | Description |
| --- | --- | --- |
| `data` | [`IOPayload`](https://v2.tauri.app/reference/javascript/shell/#iopayload) \| `number`\[\] | The message to write, either a string or a byte array. |

###### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`void`\>

A promise indicating the success or failure of the operation.

###### Example

```typescript
import { Command } from '@tauri-apps/plugin-shell';
const command = Command.create('node');
const child = await command.spawn();
await child.write('message');
await child.write([0, 1, 2, 3, 4, 5]);
```

###### Since

2.0.0

* * *

### Command

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L374](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L374)

The entry point for spawning child processes. It emits the `close` and `error` events.

#### Example

```typescript
import { Command } from '@tauri-apps/plugin-shell';
const command = Command.create('node');
command.on('close', data => {
  console.log(`command finished with code ${data.code} and signal ${data.signal}`)
});
command.on('error', error => console.error(`command error: "${error}"`));
command.stdout.on('data', line => console.log(`command stdout: "${line}"`));
command.stderr.on('data', line => console.log(`command stderr: "${line}"`));


const child = await command.spawn();
console.log('pid:', child.pid);
```

#### Since

2.0.0

#### Extends

-   [`EventEmitter`](https://v2.tauri.app/reference/javascript/shell/#eventemitter)<[`CommandEvents`](https://v2.tauri.app/reference/javascript/shell/#commandevents)\>

#### Type Parameters

| Type Parameter |
| --- |
| `O` _extends_ [`IOPayload`](https://v2.tauri.app/reference/javascript/shell/#iopayload) |

#### Properties

| Property | Modifier | Type | Description | Defined in |
| --- | --- | --- | --- | --- |
| `stderr` | `readonly` | [`EventEmitter`](https://v2.tauri.app/reference/javascript/shell/#eventemitter)<[`OutputEvents`](https://v2.tauri.app/reference/javascript/shell/#outputevents)<`O`\>> | Event emitter for the `stderr`. Emits the `data` event. | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L384](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L384) |
| `stdout` | `readonly` | [`EventEmitter`](https://v2.tauri.app/reference/javascript/shell/#eventemitter)<[`OutputEvents`](https://v2.tauri.app/reference/javascript/shell/#outputevents)<`O`\>> | Event emitter for the `stdout`. Emits the `data` event. | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L382](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L382) |

#### Methods

##### addListener()

```ts
addListener<N>(eventName, listener): this;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L118](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L118)

Alias for `emitter.on(eventName, listener)`.

###### Type Parameters

| Type Parameter |
| --- |
| `N` _extends_ keyof [`CommandEvents`](https://v2.tauri.app/reference/javascript/shell/#commandevents) |

###### Parameters

| Parameter | Type |
| --- | --- |
| `eventName` | `N` |
| `listener` | (`arg`) => `void` |

###### Returns

`this`

###### Since

2.0.0

###### Inherited from

[`EventEmitter`](https://v2.tauri.app/reference/javascript/shell/#eventemitter).[`addListener`](https://v2.tauri.app/reference/javascript/shell/#addlistener-1)

##### execute()

```ts
execute(): Promise<ChildProcess<O>>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L530](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L530)

Executes the command as a child process, waiting for it to finish and collecting all of its output.

###### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<[`ChildProcess`](https://v2.tauri.app/reference/javascript/shell/#childprocess)<`O`\>>

A promise resolving to the child process output.

###### Example

```typescript
import { Command } from '@tauri-apps/plugin-shell';
const output = await Command.create('echo', 'message').execute();
assert(output.code === 0);
assert(output.signal === null);
assert(output.stdout === 'message');
assert(output.stderr === '');
```

###### Since

2.0.0

##### listenerCount()

```ts
listenerCount<N>(eventName): number;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L241](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L241)

Returns the number of listeners listening to the event named `eventName`.

###### Type Parameters

| Type Parameter |
| --- |
| `N` _extends_ keyof [`CommandEvents`](https://v2.tauri.app/reference/javascript/shell/#commandevents) |

###### Parameters

| Parameter | Type |
| --- | --- |
| `eventName` | `N` |

###### Returns

`number`

###### Since

2.0.0

###### Inherited from

[`EventEmitter`](https://v2.tauri.app/reference/javascript/shell/#eventemitter).[`listenerCount`](https://v2.tauri.app/reference/javascript/shell/#listenercount-1)

##### off()

```ts
off<N>(eventName, listener): this;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L186](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L186)

Removes the all specified listener from the listener array for the event eventName Returns a reference to the `EventEmitter`, so that calls can be chained.

###### Type Parameters

| Type Parameter |
| --- |
| `N` _extends_ keyof [`CommandEvents`](https://v2.tauri.app/reference/javascript/shell/#commandevents) |

###### Parameters

| Parameter | Type |
| --- | --- |
| `eventName` | `N` |
| `listener` | (`arg`) => `void` |

###### Returns

`this`

###### Since

2.0.0

###### Inherited from

[`EventEmitter`](https://v2.tauri.app/reference/javascript/shell/#eventemitter).[`off`](https://v2.tauri.app/reference/javascript/shell/#off-1)

##### on()

```ts
on<N>(eventName, listener): this;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L147](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L147)

Adds the `listener` function to the end of the listeners array for the event named `eventName`. No checks are made to see if the `listener` has already been added. Multiple calls passing the same combination of `eventName`and `listener` will result in the `listener` being added, and called, multiple times.

Returns a reference to the `EventEmitter`, so that calls can be chained.

###### Type Parameters

| Type Parameter |
| --- |
| `N` _extends_ keyof [`CommandEvents`](https://v2.tauri.app/reference/javascript/shell/#commandevents) |

###### Parameters

| Parameter | Type |
| --- | --- |
| `eventName` | `N` |
| `listener` | (`arg`) => `void` |

###### Returns

`this`

###### Since

2.0.0

###### Inherited from

[`EventEmitter`](https://v2.tauri.app/reference/javascript/shell/#eventemitter).[`on`](https://v2.tauri.app/reference/javascript/shell/#on-1)

##### once()

```ts
once<N>(eventName, listener): this;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L169](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L169)

Adds a **one-time**`listener` function for the event named `eventName`. The next time `eventName` is triggered, this listener is removed and then invoked.

Returns a reference to the `EventEmitter`, so that calls can be chained.

###### Type Parameters

| Type Parameter |
| --- |
| `N` _extends_ keyof [`CommandEvents`](https://v2.tauri.app/reference/javascript/shell/#commandevents) |

###### Parameters

| Parameter | Type |
| --- | --- |
| `eventName` | `N` |
| `listener` | (`arg`) => `void` |

###### Returns

`this`

###### Since

2.0.0

###### Inherited from

[`EventEmitter`](https://v2.tauri.app/reference/javascript/shell/#eventemitter).[`once`](https://v2.tauri.app/reference/javascript/shell/#once-1)

##### prependListener()

```ts
prependListener<N>(eventName, listener): this;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L258](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L258)

Adds the `listener` function to the _beginning_ of the listeners array for the event named `eventName`. No checks are made to see if the `listener` has already been added. Multiple calls passing the same combination of `eventName`and `listener` will result in the `listener` being added, and called, multiple times.

Returns a reference to the `EventEmitter`, so that calls can be chained.

###### Type Parameters

| Type Parameter |
| --- |
| `N` _extends_ keyof [`CommandEvents`](https://v2.tauri.app/reference/javascript/shell/#commandevents) |

###### Parameters

| Parameter | Type |
| --- | --- |
| `eventName` | `N` |
| `listener` | (`arg`) => `void` |

###### Returns

`this`

###### Since

2.0.0

###### Inherited from

[`EventEmitter`](https://v2.tauri.app/reference/javascript/shell/#eventemitter).[`prependListener`](https://v2.tauri.app/reference/javascript/shell/#prependlistener-1)

##### prependOnceListener()

```ts
prependOnceListener<N>(eventName, listener): this;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L280](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L280)

Adds a **one-time**`listener` function for the event named `eventName` to the\_beginning\_ of the listeners array. The next time `eventName` is triggered, this listener is removed, and then invoked.

Returns a reference to the `EventEmitter`, so that calls can be chained.

###### Type Parameters

| Type Parameter |
| --- |
| `N` _extends_ keyof [`CommandEvents`](https://v2.tauri.app/reference/javascript/shell/#commandevents) |

###### Parameters

| Parameter | Type |
| --- | --- |
| `eventName` | `N` |
| `listener` | (`arg`) => `void` |

###### Returns

`this`

###### Since

2.0.0

###### Inherited from

[`EventEmitter`](https://v2.tauri.app/reference/javascript/shell/#eventemitter).[`prependOnceListener`](https://v2.tauri.app/reference/javascript/shell/#prependoncelistener-1)

##### removeAllListeners()

```ts
removeAllListeners<N>(event?): this;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L206](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L206)

Removes all listeners, or those of the specified eventName.

Returns a reference to the `EventEmitter`, so that calls can be chained.

###### Type Parameters

| Type Parameter |
| --- |
| `N` _extends_ keyof [`CommandEvents`](https://v2.tauri.app/reference/javascript/shell/#commandevents) |

###### Parameters

| Parameter | Type |
| --- | --- |
| `event?` | `N` |

###### Returns

`this`

###### Since

2.0.0

###### Inherited from

[`EventEmitter`](https://v2.tauri.app/reference/javascript/shell/#eventemitter).[`removeAllListeners`](https://v2.tauri.app/reference/javascript/shell/#removealllisteners-1)

##### removeListener()

```ts
removeListener<N>(eventName, listener): this;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L130](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L130)

Alias for `emitter.off(eventName, listener)`.

###### Type Parameters

| Type Parameter |
| --- |
| `N` _extends_ keyof [`CommandEvents`](https://v2.tauri.app/reference/javascript/shell/#commandevents) |

###### Parameters

| Parameter | Type |
| --- | --- |
| `eventName` | `N` |
| `listener` | (`arg`) => `void` |

###### Returns

`this`

###### Since

2.0.0

###### Inherited from

[`EventEmitter`](https://v2.tauri.app/reference/javascript/shell/#eventemitter).[`removeListener`](https://v2.tauri.app/reference/javascript/shell/#removelistener-1)

##### spawn()

```ts
spawn(): Promise<Child>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L479](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L479)

Executes the command as a child process, returning a handle to it.

###### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<[`Child`](https://v2.tauri.app/reference/javascript/shell/#child)\>

A promise resolving to the child process handle.

###### Since

2.0.0

##### create()

Creates a command to execute the given program.

###### Example

```typescript
import { Command } from '@tauri-apps/plugin-shell';
const command = Command.create('my-app', ['run', 'tauri']);
const output = await command.execute();
```

###### Param

**program**

The program to execute. It must be configured in your project’s capabilities.

###### Call Signature

```ts
static create(program, args?): Command<string>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L406](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L406)

###### Parameters

| Parameter | Type |
| --- | --- |
| `program` | `string` |
| `args?` | `string` \| `string`\[\] |

###### Returns

[`Command`](https://v2.tauri.app/reference/javascript/shell/#command)<`string`\>

###### Call Signature

```ts
static create(
   program,
   args?,
   options?
): Command<Uint8Array<ArrayBufferLike>>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L407](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L407)

###### Parameters

| Parameter | Type |
| --- | --- |
| `program` | `string` |
| `args?` | `string` \| `string`\[\] |
| `options?` | [`SpawnOptions`](https://v2.tauri.app/reference/javascript/shell/#spawnoptions) & `object` |

###### Returns

[`Command`](https://v2.tauri.app/reference/javascript/shell/#command)<[`Uint8Array`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Uint8Array)<`ArrayBufferLike`\>>

###### Call Signature

```ts
static create(
   program,
   args?,
   options?
): Command<string>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L412](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L412)

###### Parameters

| Parameter | Type |
| --- | --- |
| `program` | `string` |
| `args?` | `string` \| `string`\[\] |
| `options?` | [`SpawnOptions`](https://v2.tauri.app/reference/javascript/shell/#spawnoptions) |

###### Returns

[`Command`](https://v2.tauri.app/reference/javascript/shell/#command)<`string`\>

##### sidecar()

Creates a command to execute the given sidecar program.

###### Example

```typescript
import { Command } from '@tauri-apps/plugin-shell';
const command = Command.sidecar('my-sidecar');
const output = await command.execute();
```

###### Param

**program**

The program to execute. It must be configured in your project’s capabilities.

###### Call Signature

```ts
static sidecar(program, args?): Command<string>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L438](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L438)

###### Parameters

| Parameter | Type |
| --- | --- |
| `program` | `string` |
| `args?` | `string` \| `string`\[\] |

###### Returns

[`Command`](https://v2.tauri.app/reference/javascript/shell/#command)<`string`\>

###### Call Signature

```ts
static sidecar(
   program,
   args?,
   options?
): Command<Uint8Array<ArrayBufferLike>>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L439](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L439)

###### Parameters

| Parameter | Type |
| --- | --- |
| `program` | `string` |
| `args?` | `string` \| `string`\[\] |
| `options?` | [`SpawnOptions`](https://v2.tauri.app/reference/javascript/shell/#spawnoptions) & `object` |

###### Returns

[`Command`](https://v2.tauri.app/reference/javascript/shell/#command)<[`Uint8Array`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Uint8Array)<`ArrayBufferLike`\>>

###### Call Signature

```ts
static sidecar(
   program,
   args?,
   options?
): Command<string>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L444](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L444)

###### Parameters

| Parameter | Type |
| --- | --- |
| `program` | `string` |
| `args?` | `string` \| `string`\[\] |
| `options?` | [`SpawnOptions`](https://v2.tauri.app/reference/javascript/shell/#spawnoptions) |

###### Returns

[`Command`](https://v2.tauri.app/reference/javascript/shell/#command)<`string`\>

* * *

### EventEmitter

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L107](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L107)

#### Since

2.0.0

#### Extended by

-   [`Command`](https://v2.tauri.app/reference/javascript/shell/#command)

#### Type Parameters

| Type Parameter |
| --- |
| `E` _extends_ [`Record`](https://www.typescriptlang.org/docs/handbook/utility-types.html#recordkeys-type)<`string`, `any`\> |

#### Constructors

##### Constructor

```ts
new EventEmitter<E>(): EventEmitter<E>;
```

###### Returns

[`EventEmitter`](https://v2.tauri.app/reference/javascript/shell/#eventemitter)<`E`\>

#### Methods

##### addListener()

```ts
addListener<N>(eventName, listener): this;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L118](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L118)

Alias for `emitter.on(eventName, listener)`.

###### Type Parameters

| Type Parameter |
| --- |
| `N` _extends_ `string` \| `number` \| `symbol` |

###### Parameters

| Parameter | Type |
| --- | --- |
| `eventName` | `N` |
| `listener` | (`arg`) => `void` |

###### Returns

`this`

###### Since

2.0.0

##### listenerCount()

```ts
listenerCount<N>(eventName): number;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L241](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L241)

Returns the number of listeners listening to the event named `eventName`.

###### Type Parameters

| Type Parameter |
| --- |
| `N` _extends_ `string` \| `number` \| `symbol` |

###### Parameters

| Parameter | Type |
| --- | --- |
| `eventName` | `N` |

###### Returns

`number`

###### Since

2.0.0

##### off()

```ts
off<N>(eventName, listener): this;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L186](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L186)

Removes the all specified listener from the listener array for the event eventName Returns a reference to the `EventEmitter`, so that calls can be chained.

###### Type Parameters

| Type Parameter |
| --- |
| `N` _extends_ `string` \| `number` \| `symbol` |

###### Parameters

| Parameter | Type |
| --- | --- |
| `eventName` | `N` |
| `listener` | (`arg`) => `void` |

###### Returns

`this`

###### Since

2.0.0

##### on()

```ts
on<N>(eventName, listener): this;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L147](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L147)

Adds the `listener` function to the end of the listeners array for the event named `eventName`. No checks are made to see if the `listener` has already been added. Multiple calls passing the same combination of `eventName`and `listener` will result in the `listener` being added, and called, multiple times.

Returns a reference to the `EventEmitter`, so that calls can be chained.

###### Type Parameters

| Type Parameter |
| --- |
| `N` _extends_ `string` \| `number` \| `symbol` |

###### Parameters

| Parameter | Type |
| --- | --- |
| `eventName` | `N` |
| `listener` | (`arg`) => `void` |

###### Returns

`this`

###### Since

2.0.0

##### once()

```ts
once<N>(eventName, listener): this;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L169](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L169)

Adds a **one-time**`listener` function for the event named `eventName`. The next time `eventName` is triggered, this listener is removed and then invoked.

Returns a reference to the `EventEmitter`, so that calls can be chained.

###### Type Parameters

| Type Parameter |
| --- |
| `N` _extends_ `string` \| `number` \| `symbol` |

###### Parameters

| Parameter | Type |
| --- | --- |
| `eventName` | `N` |
| `listener` | (`arg`) => `void` |

###### Returns

`this`

###### Since

2.0.0

##### prependListener()

```ts
prependListener<N>(eventName, listener): this;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L258](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L258)

Adds the `listener` function to the _beginning_ of the listeners array for the event named `eventName`. No checks are made to see if the `listener` has already been added. Multiple calls passing the same combination of `eventName`and `listener` will result in the `listener` being added, and called, multiple times.

Returns a reference to the `EventEmitter`, so that calls can be chained.

###### Type Parameters

| Type Parameter |
| --- |
| `N` _extends_ `string` \| `number` \| `symbol` |

###### Parameters

| Parameter | Type |
| --- | --- |
| `eventName` | `N` |
| `listener` | (`arg`) => `void` |

###### Returns

`this`

###### Since

2.0.0

##### prependOnceListener()

```ts
prependOnceListener<N>(eventName, listener): this;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L280](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L280)

Adds a **one-time**`listener` function for the event named `eventName` to the\_beginning\_ of the listeners array. The next time `eventName` is triggered, this listener is removed, and then invoked.

Returns a reference to the `EventEmitter`, so that calls can be chained.

###### Type Parameters

| Type Parameter |
| --- |
| `N` _extends_ `string` \| `number` \| `symbol` |

###### Parameters

| Parameter | Type |
| --- | --- |
| `eventName` | `N` |
| `listener` | (`arg`) => `void` |

###### Returns

`this`

###### Since

2.0.0

##### removeAllListeners()

```ts
removeAllListeners<N>(event?): this;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L206](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L206)

Removes all listeners, or those of the specified eventName.

Returns a reference to the `EventEmitter`, so that calls can be chained.

###### Type Parameters

| Type Parameter |
| --- |
| `N` _extends_ `string` \| `number` \| `symbol` |

###### Parameters

| Parameter | Type |
| --- | --- |
| `event?` | `N` |

###### Returns

`this`

###### Since

2.0.0

##### removeListener()

```ts
removeListener<N>(eventName, listener): this;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L130](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L130)

Alias for `emitter.off(eventName, listener)`.

###### Type Parameters

| Type Parameter |
| --- |
| `N` _extends_ `string` \| `number` \| `symbol` |

###### Parameters

| Parameter | Type |
| --- | --- |
| `eventName` | `N` |
| `listener` | (`arg`) => `void` |

###### Returns

`this`

###### Since

2.0.0

## Interfaces

### ChildProcess

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L92](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L92)

#### Since

2.0.0

#### Type Parameters

| Type Parameter |
| --- |
| `O` _extends_ [`IOPayload`](https://v2.tauri.app/reference/javascript/shell/#iopayload) |

#### Properties

| Property | Type | Description | Defined in |
| --- | --- | --- | --- |
| `code` | `number` \| `null` | Exit code of the process. `null` if the process was terminated by a signal on Unix. | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L94](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L94) |
| `signal` | `number` \| `null` | If the process was terminated by a signal, represents that signal. | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L96](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L96) |
| `stderr` | `O` | The data that the process wrote to `stderr`. | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L100](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L100) |
| `stdout` | `O` | The data that the process wrote to `stdout`. | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L98](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L98) |

* * *

### CommandEvents

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L344](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L344)

#### Properties

| Property | Type | Defined in |
| --- | --- | --- |
| `close` | [`TerminatedPayload`](https://v2.tauri.app/reference/javascript/shell/#terminatedpayload) | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L345](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L345) |
| `error` | `string` | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L346](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L346) |

* * *

### OutputEvents

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L349](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L349)

#### Type Parameters

| Type Parameter |
| --- |
| `O` _extends_ [`IOPayload`](https://v2.tauri.app/reference/javascript/shell/#iopayload) |

#### Properties

| Property | Type | Defined in |
| --- | --- | --- |
| `data` | `O` | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L350](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L350) |

* * *

### SpawnOptions

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L71](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L71)

#### Since

2.0.0

#### Properties

| Property | Type | Description | Defined in |
| --- | --- | --- | --- |
| `cwd?` | `string` | Current working directory. | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L73](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L73) |
| `encoding?` | `string` | Character encoding for stdout/stderr **Since** 2.0.0 | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L81](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L81) |
| `env?` | [`Record`](https://www.typescriptlang.org/docs/handbook/utility-types.html#recordkeys-type)<`string`, `string`\> | Environment variables. set to `null` to clear the process env. | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L75](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L75) |

* * *

### TerminatedPayload

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L558](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L558)

Payload for the `Terminated` command event.

#### Properties

| Property | Type | Description | Defined in |
| --- | --- | --- | --- |
| `code` | `number` \| `null` | Exit code of the process. `null` if the process was terminated by a signal on Unix. | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L560](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L560) |
| `signal` | `number` \| `null` | If the process was terminated by a signal, represents that signal. | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L562](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L562) |

## Type Aliases

### IOPayload

```ts
type IOPayload =
  | string
  | Uint8Array;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L566](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L566)

Event payload type

## Functions

### open()

```ts
function open(path, openWith?): Promise<void>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L601](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/shell/guest-js/index.ts#L601)

Opens a path or URL with the system’s default app, or the one specified with `openWith`.

The `openWith` value must be one of `firefox`, `google chrome`, `chromium` `safari`, `open`, `start`, `xdg-open`, `gio`, `gnome-open`, `kde-open` or `wslview`.

#### Parameters

| Parameter | Type | Description |
| --- | --- | --- |
| `path` | `string` | The path or URL to open. This value is matched against the string regex defined on `tauri.conf.json > plugins > shell > open`, which defaults to \`^((mailto:\\w+) |
| `openWith?` | `string` | The app to open the file or URL with. Defaults to the system default application for the specified path type. |

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`void`\>

#### Example

```typescript
import { open } from '@tauri-apps/plugin-shell';
// opens the given URL on the default browser:
await open('https://github.com/tauri-apps/tauri');
// opens the given URL using `firefox`:
await open('https://github.com/tauri-apps/tauri', 'firefox');
// opens a file using the default program:
await open('/path/to/file');
```

#### Since

2.0.0
