# @tauri-apps/plugin-updater

Source: https://v2.tauri.app/reference/javascript/updater/

## Classes

### Update

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/updater/guest-js/index.ts#L62](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/updater/guest-js/index.ts#L62)

#### Extends

-   `Resource`

#### Constructors

##### Constructor

```ts
new Update(metadata): Update;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/updater/guest-js/index.ts#L73](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/updater/guest-js/index.ts#L73)

###### Parameters

| Parameter | Type |
| --- | --- |
| `metadata` | `UpdateMetadata` |

###### Returns

[`Update`](https://v2.tauri.app/reference/javascript/updater/#update)

###### Overrides

```ts
Resource.constructor
```

#### Properties

| Property | Type | Description | Defined in |
| --- | --- | --- | --- |
| ~`available`~ | `boolean` | **Deprecated** This is always true, check if the return value is `null` instead when using [`check`](https://v2.tauri.app/reference/javascript/updater/#check) | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/updater/guest-js/index.ts#L65](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/updater/guest-js/index.ts#L65) |
| `body?` | `string` | \- | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/updater/guest-js/index.ts#L69](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/updater/guest-js/index.ts#L69) |
| `currentVersion` | `string` | \- | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/updater/guest-js/index.ts#L66](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/updater/guest-js/index.ts#L66) |
| `date?` | `string` | \- | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/updater/guest-js/index.ts#L68](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/updater/guest-js/index.ts#L68) |
| `rawJson` | [`Record`](https://www.typescriptlang.org/docs/handbook/utility-types.html#recordkeys-type)<`string`, `unknown`\> | \- | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/updater/guest-js/index.ts#L70](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/updater/guest-js/index.ts#L70) |
| `version` | `string` | \- | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/updater/guest-js/index.ts#L67](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/updater/guest-js/index.ts#L67) |

#### Accessors

##### rid

###### Get Signature

```ts
get rid(): number;
```

**Source**: undefined

###### Returns

`number`

###### Inherited from

```ts
Resource.rid
```

#### Methods

##### close()

```ts
close(): Promise<void>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/updater/guest-js/index.ts#L148](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/updater/guest-js/index.ts#L148)

Destroys and cleans up this resource from memory. **You should not call any method on this object anymore and should drop any reference to it.**

###### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`void`\>

###### Overrides

```ts
Resource.close
```

##### download()

```ts
download(onEvent?, options?): Promise<void>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/updater/guest-js/index.ts#L84](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/updater/guest-js/index.ts#L84)

Download the updater package. Call [`install`](https://v2.tauri.app/reference/javascript/updater/#install) later to install it

###### Parameters

| Parameter | Type |
| --- | --- |
| `onEvent?` | (`progress`) => `void` |
| `options?` | [`DownloadOptions`](https://v2.tauri.app/reference/javascript/updater/#downloadoptions) |

###### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`void`\>

##### downloadAndInstall()

```ts
downloadAndInstall(onEvent?, options?): Promise<void>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/updater/guest-js/index.ts#L132](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/updater/guest-js/index.ts#L132)

Downloads the updater package and installs it

## Platform-specific:

-   **Windows:** This function exits the app after launching the updater installer successfully
-   **macOS / Linux:** You need to relaunch the app to run the newly install version

###### Parameters

| Parameter | Type |
| --- | --- |
| `onEvent?` | (`progress`) => `void` |
| `options?` | [`DownloadOptions`](https://v2.tauri.app/reference/javascript/updater/#downloadoptions) & `InstallOptions` |

###### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`void`\>

##### install()

```ts
install(options?): Promise<void>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/updater/guest-js/index.ts#L109](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/updater/guest-js/index.ts#L109)

Install downloaded updater package. Must be called after [`download`](https://v2.tauri.app/reference/javascript/updater/#download).

## Platform-specific:

-   **Windows:** This function exits the app after launching the updater installer successfully
-   **macOS / Linux:** You need to relaunch the app to run the newly install version

###### Parameters

| Parameter | Type |
| --- | --- |
| `options?` | `InstallOptions` |

###### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`void`\>

## Interfaces

### CheckOptions

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/updater/guest-js/index.ts#L8](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/updater/guest-js/index.ts#L8)

Options used when checking for updates

#### Properties

| Property | Type | Description | Defined in |
| --- | --- | --- | --- |
| `headers?` | `HeadersInit` | Request headers | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/updater/guest-js/index.ts#L12](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/updater/guest-js/index.ts#L12) |
| `proxy?` | `string` | A proxy url to be used when checking and downloading updates. | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/updater/guest-js/index.ts#L20](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/updater/guest-js/index.ts#L20) |
| `target?` | `string` | Target identifier for the running application. This is sent to the backend. | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/updater/guest-js/index.ts#L24](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/updater/guest-js/index.ts#L24) |
| `timeout?` | `number` | Timeout in milliseconds | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/updater/guest-js/index.ts#L16](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/updater/guest-js/index.ts#L16) |

* * *

### DownloadOptions

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/updater/guest-js/index.ts#L28](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/updater/guest-js/index.ts#L28)

Options used when downloading an update

#### Properties

| Property | Type | Description | Defined in |
| --- | --- | --- | --- |
| `headers?` | `HeadersInit` | Request headers | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/updater/guest-js/index.ts#L32](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/updater/guest-js/index.ts#L32) |
| `timeout?` | `number` | Timeout in milliseconds | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/updater/guest-js/index.ts#L36](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/updater/guest-js/index.ts#L36) |

## Type Aliases

### DownloadEvent

```ts
type DownloadEvent =
  | {
  data: {
     contentLength?: number;
  };
  event: "Started";
}
  | {
  data: {
     chunkLength: number;
  };
  event: "Progress";
}
  | {
  event: "Finished";
};
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/updater/guest-js/index.ts#L57](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/updater/guest-js/index.ts#L57)

Updater download event

## Functions

### check()

```ts
function check(options?): Promise<Update | null>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/updater/guest-js/index.ts#L155](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/updater/guest-js/index.ts#L155)

Check for updates, resolves to `null` if no updates are available

#### Parameters

| Parameter | Type |
| --- | --- |
| `options?` | [`CheckOptions`](https://v2.tauri.app/reference/javascript/updater/#checkoptions) |

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<[`Update`](https://v2.tauri.app/reference/javascript/updater/#update) | `null`\>
