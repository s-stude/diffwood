# @tauri-apps/plugin-barcode-scanner

Source: https://v2.tauri.app/reference/javascript/barcode-scanner/

## Enumerations

### Format

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/barcode-scanner/guest-js/index.ts#L13](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/barcode-scanner/guest-js/index.ts#L13)

#### Enumeration Members

##### Aztec

```ts
Aztec: "AZTEC";
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/barcode-scanner/guest-js/index.ts#L30](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/barcode-scanner/guest-js/index.ts#L30)

##### Codabar

```ts
Codabar: "CODABAR";
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/barcode-scanner/guest-js/index.ts#L28](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/barcode-scanner/guest-js/index.ts#L28)

Not supported on iOS.

##### Code128

```ts
Code128: "CODE_128";
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/barcode-scanner/guest-js/index.ts#L24](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/barcode-scanner/guest-js/index.ts#L24)

##### Code39

```ts
Code39: "CODE_39";
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/barcode-scanner/guest-js/index.ts#L22](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/barcode-scanner/guest-js/index.ts#L22)

##### Code93

```ts
Code93: "CODE_93";
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/barcode-scanner/guest-js/index.ts#L23](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/barcode-scanner/guest-js/index.ts#L23)

##### DataMatrix

```ts
DataMatrix: "DATA_MATRIX";
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/barcode-scanner/guest-js/index.ts#L31](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/barcode-scanner/guest-js/index.ts#L31)

##### EAN13

```ts
EAN13: "EAN_13";
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/barcode-scanner/guest-js/index.ts#L21](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/barcode-scanner/guest-js/index.ts#L21)

##### EAN8

```ts
EAN8: "EAN_8";
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/barcode-scanner/guest-js/index.ts#L20](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/barcode-scanner/guest-js/index.ts#L20)

##### GS1DataBar

```ts
GS1DataBar: "GS1_DATA_BAR";
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/barcode-scanner/guest-js/index.ts#L36](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/barcode-scanner/guest-js/index.ts#L36)

Not supported on Android. Requires iOS 15.4+

##### GS1DataBarExpanded

```ts
GS1DataBarExpanded: "GS1_DATA_BAR_EXPANDED";
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/barcode-scanner/guest-js/index.ts#L44](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/barcode-scanner/guest-js/index.ts#L44)

Not supported on Android. Requires iOS 15.4+

##### GS1DataBarLimited

```ts
GS1DataBarLimited: "GS1_DATA_BAR_LIMITED";
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/barcode-scanner/guest-js/index.ts#L40](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/barcode-scanner/guest-js/index.ts#L40)

Not supported on Android. Requires iOS 15.4+

##### ITF

```ts
ITF: "ITF";
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/barcode-scanner/guest-js/index.ts#L29](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/barcode-scanner/guest-js/index.ts#L29)

##### PDF417

```ts
PDF417: "PDF_417";
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/barcode-scanner/guest-js/index.ts#L32](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/barcode-scanner/guest-js/index.ts#L32)

##### QRCode

```ts
QRCode: "QR_CODE";
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/barcode-scanner/guest-js/index.ts#L14](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/barcode-scanner/guest-js/index.ts#L14)

##### UPC\_A

```ts
UPC_A: "UPC_A";
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/barcode-scanner/guest-js/index.ts#L18](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/barcode-scanner/guest-js/index.ts#L18)

Not supported on iOS.

##### UPC\_E

```ts
UPC_E: "UPC_E";
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/barcode-scanner/guest-js/index.ts#L19](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/barcode-scanner/guest-js/index.ts#L19)

## Interfaces

### Scanned

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/barcode-scanner/guest-js/index.ts#L53](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/barcode-scanner/guest-js/index.ts#L53)

#### Properties

| Property | Type | Defined in |
| --- | --- | --- |
| `bounds` | `unknown` | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/barcode-scanner/guest-js/index.ts#L56](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/barcode-scanner/guest-js/index.ts#L56) |
| `content` | `string` | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/barcode-scanner/guest-js/index.ts#L54](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/barcode-scanner/guest-js/index.ts#L54) |
| `format` | [`Format`](https://v2.tauri.app/reference/javascript/barcode-scanner/#format) | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/barcode-scanner/guest-js/index.ts#L55](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/barcode-scanner/guest-js/index.ts#L55) |

* * *

### ScanOptions

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/barcode-scanner/guest-js/index.ts#L47](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/barcode-scanner/guest-js/index.ts#L47)

#### Properties

| Property | Type | Defined in |
| --- | --- | --- |
| `cameraDirection?` | `"back"` \| `"front"` | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/barcode-scanner/guest-js/index.ts#L48](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/barcode-scanner/guest-js/index.ts#L48) |
| `formats?` | [`Format`](https://v2.tauri.app/reference/javascript/barcode-scanner/#format)\[\] | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/barcode-scanner/guest-js/index.ts#L49](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/barcode-scanner/guest-js/index.ts#L49) |
| `windowed?` | `boolean` | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/barcode-scanner/guest-js/index.ts#L50](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/barcode-scanner/guest-js/index.ts#L50) |

## Type Aliases

### PermissionState

```ts
type PermissionState = "granted" | "denied" | "prompt" | "prompt-with-rationale";
```

**Source**: undefined

## Functions

### cancel()

```ts
function cancel(): Promise<void>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/barcode-scanner/guest-js/index.ts#L70](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/barcode-scanner/guest-js/index.ts#L70)

Cancel the current scan process.

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`void`\>

* * *

### checkPermissions()

```ts
function checkPermissions(): Promise<PermissionState>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/barcode-scanner/guest-js/index.ts#L77](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/barcode-scanner/guest-js/index.ts#L77)

Get permission state.

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`PermissionState`\>

* * *

### openAppSettings()

```ts
function openAppSettings(): Promise<void>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/barcode-scanner/guest-js/index.ts#L95](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/barcode-scanner/guest-js/index.ts#L95)

Open application settings. Useful if permission was denied and the user must manually enable it.

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`void`\>

* * *

### requestPermissions()

```ts
function requestPermissions(): Promise<PermissionState>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/barcode-scanner/guest-js/index.ts#L86](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/barcode-scanner/guest-js/index.ts#L86)

Request permissions to use the camera.

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`PermissionState`\>

* * *

### scan()

```ts
function scan(options?): Promise<Scanned>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/barcode-scanner/guest-js/index.ts#L63](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/barcode-scanner/guest-js/index.ts#L63)

Start scanning.

#### Parameters

| Parameter | Type | Description |
| --- | --- | --- |
| `options?` | [`ScanOptions`](https://v2.tauri.app/reference/javascript/barcode-scanner/#scanoptions) | \- |

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<[`Scanned`](https://v2.tauri.app/reference/javascript/barcode-scanner/#scanned)\>
