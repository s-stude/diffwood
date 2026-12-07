# @tauri-apps/plugin-nfc

Source: https://v2.tauri.app/reference/javascript/nfc/

## Enumerations

### NFCTypeNameFormat

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L80](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L80)

#### Enumeration Members

##### AbsoluteURI

```ts
AbsoluteURI: 3;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L84](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L84)

##### Empty

```ts
Empty: 0;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L81](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L81)

##### Media

```ts
Media: 2;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L83](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L83)

##### NfcExternal

```ts
NfcExternal: 4;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L85](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L85)

##### NfcWellKnown

```ts
NfcWellKnown: 1;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L82](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L82)

##### Unchanged

```ts
Unchanged: 6;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L87](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L87)

##### Unknown

```ts
Unknown: 5;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L86](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L86)

* * *

### TechKind

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L16](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L16)

#### Enumeration Members

##### IsoDep

```ts
IsoDep: 0;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L17](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L17)

##### MifareClassic

```ts
MifareClassic: 1;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L18](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L18)

##### MifareUltralight

```ts
MifareUltralight: 2;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L19](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L19)

##### Ndef

```ts
Ndef: 3;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L20](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L20)

##### NdefFormatable

```ts
NdefFormatable: 4;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L21](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L21)

##### NfcA

```ts
NfcA: 5;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L22](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L22)

##### NfcB

```ts
NfcB: 6;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L23](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L23)

##### NfcBarcode

```ts
NfcBarcode: 7;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L24](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L24)

##### NfcF

```ts
NfcF: 8;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L25](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L25)

##### NfcV

```ts
NfcV: 9;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L26](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L26)

## Interfaces

### NFCRecord

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L103](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L103)

#### Properties

| Property | Type | Defined in |
| --- | --- | --- |
| `format` | [`NFCTypeNameFormat`](https://v2.tauri.app/reference/javascript/nfc/#nfctypenameformat) | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L104](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L104) |
| `id` | `number`\[\] | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L106](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L106) |
| `kind` | `number`\[\] | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L105](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L105) |
| `payload` | `number`\[\] | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L107](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L107) |

* * *

### ScanOptions

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L62](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L62)

#### Properties

| Property | Type | Description | Defined in |
| --- | --- | --- | --- |
| `keepSessionAlive?` | `boolean` | \- | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L63](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L63) |
| `message?` | `string` | Message displayed in the UI. iOS only. | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L65](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L65) |
| `successMessage?` | `string` | Message displayed in the UI when the message has been read. iOS only. | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L67](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L67) |

* * *

### Tag

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L97](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L97)

#### Properties

| Property | Type | Defined in |
| --- | --- | --- |
| `id` | `number`\[\] | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L98](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L98) |
| `kind` | `string`\[\] | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L99](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L99) |
| `records` | [`TagRecord`](https://v2.tauri.app/reference/javascript/nfc/#tagrecord)\[\] | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L100](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L100) |

* * *

### TagRecord

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L90](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L90)

#### Properties

| Property | Type | Defined in |
| --- | --- | --- |
| `id` | `number`\[\] | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L93](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L93) |
| `kind` | `number`\[\] | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L92](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L92) |
| `payload` | `number`\[\] | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L94](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L94) |
| `tnf` | [`NFCTypeNameFormat`](https://v2.tauri.app/reference/javascript/nfc/#nfctypenameformat) | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L91](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L91) |

* * *

### UriFilter

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L10](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L10)

#### Properties

| Property | Type | Defined in |
| --- | --- | --- |
| `host?` | `string` | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L12](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L12) |
| `pathPrefix?` | `string` | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L13](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L13) |
| `scheme?` | `string` | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L11](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L11) |

* * *

### WriteOptions

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L70](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L70)

#### Properties

| Property | Type | Description | Defined in |
| --- | --- | --- | --- |
| `kind?` | [`ScanKind`](https://v2.tauri.app/reference/javascript/nfc/#scankind) | \- | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L71](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L71) |
| `message?` | `string` | Message displayed in the UI when reading the tag. iOS only. | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L73](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L73) |
| `successfulReadMessage?` | `string` | Message displayed in the UI when the tag has been read. iOS only. | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L75](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L75) |
| `successMessage?` | `string` | Message displayed in the UI when the message has been written. iOS only. | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L77](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L77) |

## Type Aliases

### ScanKind

```ts
type ScanKind =
  | {
  mimeType?: string;
  type: "tag";
  uri?: UriFilter;
}
  | {
  mimeType?: string;
  techLists?: TechKind[][];
  type: "ndef";
  uri?: UriFilter;
};
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L29](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L29)

#### Union Members

##### Type Literal

```ts
{
  mimeType?: string;
  type: "tag";
  uri?: UriFilter;
}
```

* * *

##### Type Literal

```ts
{
  mimeType?: string;
  techLists?: TechKind[][];
  type: "ndef";
  uri?: UriFilter;
}
```

| Name | Type | Description | Defined in |
| --- | --- | --- | --- |
| `mimeType?` | `string` | \- | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L38](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L38) |
| `techLists?` | [`TechKind`](https://v2.tauri.app/reference/javascript/nfc/#techkind)\[\]\[\] | Each of the tech-lists is considered independently and the activity is considered a match if any single tech-list matches the tag that was discovered. This provides AND and OR semantics for filtering desired techs. See [https://developer.android.com/reference/android/nfc/NfcAdapter#ACTION\_TECH\_DISCOVERED](https://developer.android.com/reference/android/nfc/NfcAdapter#ACTION_TECH_DISCOVERED) for more information. Examples `import type { TechKind } from "@tauri-apps/plugin-nfc" const techLists = [ // capture anything using NfcF [TechKind.NfcF], // capture all MIFARE Classics with NDEF payloads [TechKind.NfcA, TechKind.MifareClassic, TechKind.Ndef] ]` | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L59](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L59) |
| `type` | `"ndef"` | \- | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L36](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L36) |
| `uri?` | [`UriFilter`](https://v2.tauri.app/reference/javascript/nfc/#urifilter) | \- | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L37](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L37) |

## Variables

### RTD\_TEXT

```ts
const RTD_TEXT: number[];
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L7](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L7)

* * *

### RTD\_URI

```ts
const RTD_URI: number[];
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L8](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L8)

## Functions

### isAvailable()

```ts
function isAvailable(): Promise<boolean>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L271](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L271)

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`boolean`\>

* * *

### record()

```ts
function record(
   format,
   kind,
   id,
   payload
): NFCRecord;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L110](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L110)

#### Parameters

| Parameter | Type |
| --- | --- |
| `format` | [`NFCTypeNameFormat`](https://v2.tauri.app/reference/javascript/nfc/#nfctypenameformat) |
| `kind` | `string` \| `number`\[\] |
| `id` | `string` \| `number`\[\] |
| `payload` | `string` \| `number`\[\] |

#### Returns

[`NFCRecord`](https://v2.tauri.app/reference/javascript/nfc/#nfcrecord)

* * *

### scan()

```ts
function scan(kind, options?): Promise<Tag>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L231](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L231)

Scans an NFC tag.

```javascript
import { scan } from "@tauri-apps/plugin-nfc";
await scan({ type: "tag" });
```

See [https://developer.android.com/develop/connectivity/nfc/nfc#ndef](https://developer.android.com/develop/connectivity/nfc/nfc#ndef) for more information.

#### Parameters

| Parameter | Type | Description |
| --- | --- | --- |
| `kind` | [`ScanKind`](https://v2.tauri.app/reference/javascript/nfc/#scankind) | \- |
| `options?` | [`ScanOptions`](https://v2.tauri.app/reference/javascript/nfc/#scanoptions) | \- |

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<[`Tag`](https://v2.tauri.app/reference/javascript/nfc/#tag)\>

* * *

### textRecord()

```ts
function textRecord(
   text,
   id?,
   language?
): NFCRecord;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L130](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L130)

#### Parameters

| Parameter | Type | Default value |
| --- | --- | --- |
| `text` | `string` | `undefined` |
| `id?` | `string` \| `number`\[\] | `undefined` |
| `language?` | `string` | `'en'` |

#### Returns

[`NFCRecord`](https://v2.tauri.app/reference/javascript/nfc/#nfcrecord)

* * *

### uriRecord()

```ts
function uriRecord(uri, id?): NFCRecord;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L203](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L203)

#### Parameters

| Parameter | Type |
| --- | --- |
| `uri` | `string` |
| `id?` | `string` \| `number`\[\] |

#### Returns

[`NFCRecord`](https://v2.tauri.app/reference/javascript/nfc/#nfcrecord)

* * *

### write()

```ts
function write(records, options?): Promise<void>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L256](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/nfc/guest-js/index.ts#L256)

Write to an NFC tag.

```javascript
import { uriRecord, write } from "@tauri-apps/plugin-nfc";
await write([uriRecord("https://tauri.app")], { kind: { type: "ndef" } });
```

If you did not previously call [scan](https://v2.tauri.app/reference/javascript/nfc/#scan) with [ScanOptions.keepSessionAlive](https://v2.tauri.app/reference/javascript/nfc/#keepsessionalive) set to true, it will first scan the tag then write to it.

#### Parameters

| Parameter | Type | Description |
| --- | --- | --- |
| `records` | [`NFCRecord`](https://v2.tauri.app/reference/javascript/nfc/#nfcrecord)\[\] | \- |
| `options?` | [`WriteOptions`](https://v2.tauri.app/reference/javascript/nfc/#writeoptions) | \- |

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`void`\>
