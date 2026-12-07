# @tauri-apps/plugin-upload

Source: https://v2.tauri.app/reference/javascript/upload/

## Enumerations

### HttpMethod

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/upload/guest-js/index.ts#L16](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/upload/guest-js/index.ts#L16)

#### Enumeration Members

##### Patch

```ts
Patch: "PATCH";
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/upload/guest-js/index.ts#L19](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/upload/guest-js/index.ts#L19)

##### Post

```ts
Post: "POST";
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/upload/guest-js/index.ts#L17](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/upload/guest-js/index.ts#L17)

##### Put

```ts
Put: "PUT";
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/upload/guest-js/index.ts#L18](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/upload/guest-js/index.ts#L18)

## Functions

### download()

```ts
function download(
   url,
   filePath,
   progressHandler?,
   headers?,
   body?
): Promise<void>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/upload/guest-js/index.ts#L53](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/upload/guest-js/index.ts#L53)

#### Parameters

| Parameter | Type |
| --- | --- |
| `url` | `string` |
| `filePath` | `string` |
| `progressHandler?` | `ProgressHandler` |
| `headers?` | [`Map`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Map)<`string`, `string`\> |
| `body?` | `string` |

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`void`\>

* * *

### upload()

```ts
function upload(
   url,
   filePath,
   progressHandler?,
   headers?,
   method?
): Promise<string>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/upload/guest-js/index.ts#L22](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/upload/guest-js/index.ts#L22)

#### Parameters

| Parameter | Type |
| --- | --- |
| `url` | `string` |
| `filePath` | `string` |
| `progressHandler?` | `ProgressHandler` |
| `headers?` | [`Map`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Map)<`string`, `string`\> |
| `method?` | [`HttpMethod`](https://v2.tauri.app/reference/javascript/upload/#httpmethod) |

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`string`\>
