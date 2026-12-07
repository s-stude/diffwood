# @tauri-apps/plugin-geolocation

Source: https://v2.tauri.app/reference/javascript/geolocation/

## Type Aliases

### Coordinates

```ts
type Coordinates = object;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/geolocation/guest-js/index.ts#L12](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/geolocation/guest-js/index.ts#L12)

#### Properties

| Property | Type | Description | Defined in |
| --- | --- | --- | --- |
| `accuracy` | `number` | Accuracy level of the latitude and longitude coordinates in meters. | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/geolocation/guest-js/index.ts#L24](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/geolocation/guest-js/index.ts#L24) |
| `altitude` | `number` \| `null` | The altitude the user is at, if available. | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/geolocation/guest-js/index.ts#L33](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/geolocation/guest-js/index.ts#L33) |
| `altitudeAccuracy` | `number` \| `null` | Accuracy level of the altitude coordinate in meters, if available. Available on all iOS versions and on Android 8 and above. | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/geolocation/guest-js/index.ts#L29](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/geolocation/guest-js/index.ts#L29) |
| `heading` | `number` \| `null` | The heading the user is facing, if available. | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/geolocation/guest-js/index.ts#L38](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/geolocation/guest-js/index.ts#L38) |
| `latitude` | `number` | Latitude in decimal degrees. | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/geolocation/guest-js/index.ts#L16](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/geolocation/guest-js/index.ts#L16) |
| `longitude` | `number` | Longitude in decimal degrees. | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/geolocation/guest-js/index.ts#L20](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/geolocation/guest-js/index.ts#L20) |
| `speed` | `number` \| `null` | \- | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/geolocation/guest-js/index.ts#L34](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/geolocation/guest-js/index.ts#L34) |

* * *

### PermissionStatus

```ts
type PermissionStatus = object;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/geolocation/guest-js/index.ts#L41](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/geolocation/guest-js/index.ts#L41)

#### Properties

| Property | Type | Description | Defined in |
| --- | --- | --- | --- |
| `coarseLocation` | `PermissionState` | Permissions state for the coarseLoaction alias. On Android it requests/checks ACCESS\_COARSE\_LOCATION. On Android 12+, users can choose between Approximate location (ACCESS\_COARSE\_LOCATION) and Precise location (ACCESS\_FINE\_LOCATION). On iOS it will have the same value as the `location` alias. | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/geolocation/guest-js/index.ts#L59](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/geolocation/guest-js/index.ts#L59) |
| `location` | `PermissionState` | Permission state for the location alias. On Android it requests/checks both ACCESS\_COARSE\_LOCATION and ACCESS\_FINE\_LOCATION permissions. On iOS it requests/checks location permissions. | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/geolocation/guest-js/index.ts#L49](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/geolocation/guest-js/index.ts#L49) |

* * *

### PermissionType

```ts
type PermissionType = "location" | "coarseLocation";
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/geolocation/guest-js/index.ts#L62](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/geolocation/guest-js/index.ts#L62)

* * *

### Position

```ts
type Position = object;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/geolocation/guest-js/index.ts#L64](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/geolocation/guest-js/index.ts#L64)

#### Properties

| Property | Type | Description | Defined in |
| --- | --- | --- | --- |
| `coords` | [`Coordinates`](https://v2.tauri.app/reference/javascript/geolocation/#coordinates) | The GPD coordinates along with the accuracy of the data. | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/geolocation/guest-js/index.ts#L72](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/geolocation/guest-js/index.ts#L72) |
| `timestamp` | `number` | Creation time for these coordinates. | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/geolocation/guest-js/index.ts#L68](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/geolocation/guest-js/index.ts#L68) |

* * *

### PositionOptions

```ts
type PositionOptions = object;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/geolocation/guest-js/index.ts#L75](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/geolocation/guest-js/index.ts#L75)

#### Properties

| Property | Type | Description | Defined in |
| --- | --- | --- | --- |
| `enableHighAccuracy` | `boolean` | High accuracy mode (such as GPS, if available) Will be ignored on Android 12+ if users didn’t grant the ACCESS\_FINE\_LOCATION permission (`coarseLocation` permission). | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/geolocation/guest-js/index.ts#L80](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/geolocation/guest-js/index.ts#L80) |
| `maximumAge` | `number` | The maximum age in milliseconds of a possible cached position that is acceptable to return. Default: 0 Ignored on iOS | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/geolocation/guest-js/index.ts#L92](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/geolocation/guest-js/index.ts#L92) |
| `timeout` | `number` | The maximum wait time in milliseconds for location updates. On Android the timeout gets ignored for getCurrentPosition. Ignored on iOS | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/geolocation/guest-js/index.ts#L86](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/geolocation/guest-js/index.ts#L86) |

## Functions

### checkPermissions()

```ts
function checkPermissions(): Promise<PermissionStatus>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/geolocation/guest-js/index.ts#L128](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/geolocation/guest-js/index.ts#L128)

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<[`PermissionStatus`](https://v2.tauri.app/reference/javascript/geolocation/#permissionstatus)\>

* * *

### clearWatch()

```ts
function clearWatch(channelId): Promise<void>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/geolocation/guest-js/index.ts#L122](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/geolocation/guest-js/index.ts#L122)

#### Parameters

| Parameter | Type |
| --- | --- |
| `channelId` | `number` |

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`void`\>

* * *

### getCurrentPosition()

```ts
function getCurrentPosition(options?): Promise<Position>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/geolocation/guest-js/index.ts#L114](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/geolocation/guest-js/index.ts#L114)

#### Parameters

| Parameter | Type |
| --- | --- |
| `options?` | [`PositionOptions`](https://v2.tauri.app/reference/javascript/geolocation/#positionoptions) |

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<[`Position`](https://v2.tauri.app/reference/javascript/geolocation/#position)\>

* * *

### requestPermissions()

```ts
function requestPermissions(permissions): Promise<PermissionStatus>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/geolocation/guest-js/index.ts#L132](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/geolocation/guest-js/index.ts#L132)

#### Parameters

| Parameter | Type |
| --- | --- |
| `permissions` | \| [`PermissionType`](https://v2.tauri.app/reference/javascript/geolocation/#permissiontype)\[\] \| `null` |

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<[`PermissionStatus`](https://v2.tauri.app/reference/javascript/geolocation/#permissionstatus)\>

* * *

### watchPosition()

```ts
function watchPosition(options, cb): Promise<number>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/geolocation/guest-js/index.ts#L95](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/geolocation/guest-js/index.ts#L95)

#### Parameters

| Parameter | Type |
| --- | --- |
| `options` | [`PositionOptions`](https://v2.tauri.app/reference/javascript/geolocation/#positionoptions) |
| `cb` | (`location`, `error?`) => `void` |

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`number`\>
