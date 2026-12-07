# path

Source: https://v2.tauri.app/reference/javascript/api/namespacepath/

The path module provides utilities for working with file and directory paths.

This package is also accessible with `window.__TAURI__.path` when [`app.withGlobalTauri`](https://v2.tauri.app/reference/config/#withglobaltauri) in `tauri.conf.json` is set to `true`.

It is recommended to allowlist only the APIs you use for optimal bundle size and security.

Platform-specific

-   **Android:** The user directories are sandboxed per app. `desktopDir`, `executableDir`, `fontDir`, `runtimeDir` and `templateDir` — and the matching [BaseDirectory](https://v2.tauri.app/reference/javascript/api/namespacepath/#basedirectory) variants — do not exist on Android at all. The remaining ones resolve inside the app’s own storage, so they are not shared with other apps, and `videoDir` resolves to the app-specific Movies directory.
-   **iOS:** Every directory resolves inside the app sandbox, so paths are private to your app and change between installs. Resolve them at runtime instead of persisting absolute paths.

## Remarks

All commands used by this module are part of the `core:path:default` permission set, which is enabled by default, so no extra capability configuration is needed.

## Enumerations

### BaseDirectory

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L35](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L35)

#### Since

2.0.0

#### Enumeration Members

##### AppCache

```ts
AppCache: 16;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L104](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L104)

###### See

[appCacheDir](https://v2.tauri.app/reference/javascript/api/namespacepath/#appcachedir) for more information.

##### AppConfig

```ts
AppConfig: 13;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L92](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L92)

###### See

[appConfigDir](https://v2.tauri.app/reference/javascript/api/namespacepath/#appconfigdir) for more information.

##### AppData

```ts
AppData: 14;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L96](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L96)

###### See

[appDataDir](https://v2.tauri.app/reference/javascript/api/namespacepath/#appdatadir) for more information.

##### AppLocalData

```ts
AppLocalData: 15;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L100](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L100)

###### See

[appLocalDataDir](https://v2.tauri.app/reference/javascript/api/namespacepath/#applocaldatadir) for more information.

##### AppLog

```ts
AppLog: 17;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L108](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L108)

###### See

[appLogDir](https://v2.tauri.app/reference/javascript/api/namespacepath/#applogdir) for more information.

##### Audio

```ts
Audio: 1;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L39](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L39)

###### See

[audioDir](https://v2.tauri.app/reference/javascript/api/namespacepath/#audiodir) for more information.

##### Cache

```ts
Cache: 2;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L43](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L43)

###### See

[cacheDir](https://v2.tauri.app/reference/javascript/api/namespacepath/#cachedir) for more information.

##### Config

```ts
Config: 3;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L47](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L47)

###### See

[configDir](https://v2.tauri.app/reference/javascript/api/namespacepath/#configdir) for more information.

##### Data

```ts
Data: 4;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L51](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L51)

###### See

[dataDir](https://v2.tauri.app/reference/javascript/api/namespacepath/#datadir) for more information.

##### Desktop

```ts
Desktop: 18;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L116](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L116)

###### See

[desktopDir](https://v2.tauri.app/reference/javascript/api/namespacepath/#desktopdir) for more information.

Platform-specific

-   **Android:** Unsupported, this variant does not exist on Android.

##### Document

```ts
Document: 6;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L59](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L59)

###### See

[documentDir](https://v2.tauri.app/reference/javascript/api/namespacepath/#documentdir) for more information.

##### Download

```ts
Download: 7;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L63](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L63)

###### See

[downloadDir](https://v2.tauri.app/reference/javascript/api/namespacepath/#downloaddir) for more information.

##### Executable

```ts
Executable: 19;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L124](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L124)

###### See

[executableDir](https://v2.tauri.app/reference/javascript/api/namespacepath/#executabledir) for more information.

Platform-specific

-   **Android:** Unsupported, this variant does not exist on Android.

##### Font

```ts
Font: 20;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L132](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L132)

###### See

[fontDir](https://v2.tauri.app/reference/javascript/api/namespacepath/#fontdir) for more information.

Platform-specific

-   **Android:** Unsupported, this variant does not exist on Android.

##### Home

```ts
Home: 21;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L136](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L136)

###### See

[homeDir](https://v2.tauri.app/reference/javascript/api/namespacepath/#homedir) for more information.

##### LocalData

```ts
LocalData: 5;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L55](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L55)

###### See

[localDataDir](https://v2.tauri.app/reference/javascript/api/namespacepath/#localdatadir) for more information.

##### Picture

```ts
Picture: 8;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L67](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L67)

###### See

[pictureDir](https://v2.tauri.app/reference/javascript/api/namespacepath/#picturedir) for more information.

##### Public

```ts
Public: 9;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L71](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L71)

###### See

[publicDir](https://v2.tauri.app/reference/javascript/api/namespacepath/#publicdir) for more information.

##### Resource

```ts
Resource: 11;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L84](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L84)

###### See

[resourceDir](https://v2.tauri.app/reference/javascript/api/namespacepath/#resourcedir) for more information.

##### Runtime

```ts
Runtime: 22;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L144](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L144)

###### See

[runtimeDir](https://v2.tauri.app/reference/javascript/api/namespacepath/#runtimedir) for more information.

Platform-specific

-   **Android:** Unsupported, this variant does not exist on Android.

##### Temp

```ts
Temp: 12;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L88](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L88)

###### See

[tempDir](https://v2.tauri.app/reference/javascript/api/namespacepath/#tempdir) for more information.

##### Template

```ts
Template: 23;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L152](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L152)

###### See

[templateDir](https://v2.tauri.app/reference/javascript/api/namespacepath/#templatedir) for more information.

Platform-specific

-   **Android:** Unsupported, this variant does not exist on Android.

##### Video

```ts
Video: 10;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L80](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L80)

###### See

[videoDir](https://v2.tauri.app/reference/javascript/api/namespacepath/#videodir) for more information.

Platform-specific

-   **Android:** Resolves to the app-specific Movies directory since 2.12.0, see [videoDir](https://v2.tauri.app/reference/javascript/api/namespacepath/#videodir).

## Functions

### appCacheDir()

```ts
function appCacheDir(): Promise<string>;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L217](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L217)

Returns the path to the suggested directory for your app’s cache files. Resolves to `${cacheDir}/${bundleIdentifier}`, where `bundleIdentifier` is the [`identifier`](https://v2.tauri.app/reference/config/#identifier) value configured in `tauri.conf.json`.

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`string`\>

#### Example

```typescript
import { appCacheDir } from '@tauri-apps/api/path';
const appCacheDirPath = await appCacheDir();
```

#### Since

1.2.0

* * *

### appConfigDir()

```ts
function appConfigDir(): Promise<string>;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L166](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L166)

Returns the path to the suggested directory for your app’s config files. Resolves to `${configDir}/${bundleIdentifier}`, where `bundleIdentifier` is the [`identifier`](https://v2.tauri.app/reference/config/#identifier) value configured in `tauri.conf.json`.

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`string`\>

#### Example

```typescript
import { appConfigDir } from '@tauri-apps/api/path';
const appConfigDirPath = await appConfigDir();
```

#### Since

1.2.0

* * *

### appDataDir()

```ts
function appDataDir(): Promise<string>;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L183](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L183)

Returns the path to the suggested directory for your app’s data files. Resolves to `${dataDir}/${bundleIdentifier}`, where `bundleIdentifier` is the [`identifier`](https://v2.tauri.app/reference/config/#identifier) value configured in `tauri.conf.json`.

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`string`\>

#### Example

```typescript
import { appDataDir } from '@tauri-apps/api/path';
const appDataDirPath = await appDataDir();
```

#### Since

1.2.0

* * *

### appLocalDataDir()

```ts
function appLocalDataDir(): Promise<string>;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L200](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L200)

Returns the path to the suggested directory for your app’s local data files. Resolves to `${localDataDir}/${bundleIdentifier}`, where `bundleIdentifier` is the [`identifier`](https://v2.tauri.app/reference/config/#identifier) value configured in `tauri.conf.json`.

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`string`\>

#### Example

```typescript
import { appLocalDataDir } from '@tauri-apps/api/path';
const appLocalDataDirPath = await appLocalDataDir();
```

#### Since

1.2.0

* * *

### appLogDir()

```ts
function appLogDir(): Promise<string>;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L670](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L670)

Returns the path to the suggested directory for your app’s log files.

Platform-specific

-   **Linux:** Resolves to `${configDir}/${bundleIdentifier}/logs`.
-   **macOS:** Resolves to `${homeDir}/Library/Logs/{bundleIdentifier}`
-   **Windows:** Resolves to `${configDir}/${bundleIdentifier}/logs`.

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`string`\>

#### Example

```typescript
import { appLogDir } from '@tauri-apps/api/path';
const appLogDirPath = await appLogDir();
```

#### Since

1.2.0

* * *

### audioDir()

```ts
function audioDir(): Promise<string>;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L239](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L239)

Returns the path to the user’s audio directory.

Platform-specific

-   **Linux:** Resolves to [`xdg-user-dirs`](https://www.freedesktop.org/wiki/Software/xdg-user-dirs/)’ `XDG_MUSIC_DIR`.
-   **macOS:** Resolves to `$HOME/Music`.
-   **Windows:** Resolves to `{FOLDERID_Music}`.

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`string`\>

#### Example

```typescript
import { audioDir } from '@tauri-apps/api/path';
const audioDirPath = await audioDir();
```

#### Since

1.0.0

* * *

### basename()

```ts
function basename(path, ext?): Promise<string>;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L800](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L800)

Returns the last portion of a `path`. Trailing directory separators are ignored.

#### Parameters

| Parameter | Type | Description |
| --- | --- | --- |
| `path` | `string` | \- |
| `ext?` | `string` | An optional file extension to be removed from the returned path. |

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`string`\>

#### Example

```typescript
import { basename } from '@tauri-apps/api/path';
const base = await basename('path/to/app.conf');
assert(base === 'app.conf');
```

#### Since

1.0.0

* * *

### cacheDir()

```ts
function cacheDir(): Promise<string>;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L261](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L261)

Returns the path to the user’s cache directory.

Platform-specific

-   **Linux:** Resolves to `$XDG_CACHE_HOME` or `$HOME/.cache`.
-   **macOS:** Resolves to `$HOME/Library/Caches`.
-   **Windows:** Resolves to `{FOLDERID_LocalAppData}`.

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`string`\>

#### Example

```typescript
import { cacheDir } from '@tauri-apps/api/path';
const cacheDirPath = await cacheDir();
```

#### Since

1.0.0

* * *

### configDir()

```ts
function configDir(): Promise<string>;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L283](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L283)

Returns the path to the user’s config directory.

Platform-specific

-   **Linux:** Resolves to `$XDG_CONFIG_HOME` or `$HOME/.config`.
-   **macOS:** Resolves to `$HOME/Library/Application Support`.
-   **Windows:** Resolves to `{FOLDERID_RoamingAppData}`.

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`string`\>

#### Example

```typescript
import { configDir } from '@tauri-apps/api/path';
const configDirPath = await configDir();
```

#### Since

1.0.0

* * *

### dataDir()

```ts
function dataDir(): Promise<string>;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L305](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L305)

Returns the path to the user’s data directory.

Platform-specific

-   **Linux:** Resolves to `$XDG_DATA_HOME` or `$HOME/.local/share`.
-   **macOS:** Resolves to `$HOME/Library/Application Support`.
-   **Windows:** Resolves to `{FOLDERID_RoamingAppData}`.

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`string`\>

#### Example

```typescript
import { dataDir } from '@tauri-apps/api/path';
const dataDirPath = await dataDir();
```

#### Since

1.0.0

* * *

### delimiter()

```ts
function delimiter(): string;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L710](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L710)

Returns the platform-specific path segment delimiter:

-   `;` on Windows
-   `:` on POSIX

#### Returns

`string`

#### Since

2.0.0

* * *

### desktopDir()

```ts
function desktopDir(): Promise<string>;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L330](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L330)

Returns the path to the user’s desktop directory.

Platform-specific

-   **Android:** Unsupported. Android has no desktop directory, the [BaseDirectory.Desktop](https://v2.tauri.app/reference/javascript/api/namespacepath/#desktop) variant does not exist there and the call rejects.
    
-   **Linux:** Resolves to [`xdg-user-dirs`](https://www.freedesktop.org/wiki/Software/xdg-user-dirs/)’ `XDG_DESKTOP_DIR`.
    
-   **macOS:** Resolves to `$HOME/Desktop`.
    
-   **Windows:** Resolves to `{FOLDERID_Desktop}`.
    

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`string`\>

#### Example

```typescript
import { desktopDir } from '@tauri-apps/api/path';
const desktopPath = await desktopDir();
```

#### Since

1.0.0

* * *

### dirname()

```ts
function dirname(path): Promise<string>;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L769](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L769)

Returns the parent directory of a given `path`. Trailing directory separators are ignored.

#### Parameters

| Parameter | Type |
| --- | --- |
| `path` | `string` |

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`string`\>

#### Example

```typescript
import { dirname } from '@tauri-apps/api/path';
const dir = await dirname('/path/to/somedir/');
assert(dir === '/path/to');
```

#### Since

1.0.0

* * *

### documentDir()

```ts
function documentDir(): Promise<string>;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L352](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L352)

Returns the path to the user’s document directory.

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`string`\>

#### Example

```typescript
import { documentDir } from '@tauri-apps/api/path';
const documentDirPath = await documentDir();
```

Platform-specific

-   **Linux:** Resolves to [`xdg-user-dirs`](https://www.freedesktop.org/wiki/Software/xdg-user-dirs/)’ `XDG_DOCUMENTS_DIR`.
-   **macOS:** Resolves to `$HOME/Documents`.
-   **Windows:** Resolves to `{FOLDERID_Documents}`.

#### Since

1.0.0

* * *

### downloadDir()

```ts
function downloadDir(): Promise<string>;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L374](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L374)

Returns the path to the user’s download directory.

Platform-specific

-   **Linux**: Resolves to [`xdg-user-dirs`](https://www.freedesktop.org/wiki/Software/xdg-user-dirs/)’ `XDG_DOWNLOAD_DIR`.
-   **macOS**: Resolves to `$HOME/Downloads`.
-   **Windows**: Resolves to `{FOLDERID_Downloads}`.

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`string`\>

#### Example

```typescript
import { downloadDir } from '@tauri-apps/api/path';
const downloadDirPath = await downloadDir();
```

#### Since

1.0.0

* * *

### executableDir()

```ts
function executableDir(): Promise<string>;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L399](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L399)

Returns the path to the user’s executable directory.

Platform-specific

-   **Android:** Unsupported. The [BaseDirectory.Executable](https://v2.tauri.app/reference/javascript/api/namespacepath/#executable) variant does not exist there and the call rejects.
    
-   **Linux:** Resolves to `$XDG_BIN_HOME/../bin` or `$XDG_DATA_HOME/../bin` or `$HOME/.local/bin`.
    
-   **macOS:** Not supported.
    
-   **Windows:** Not supported.
    

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`string`\>

#### Example

```typescript
import { executableDir } from '@tauri-apps/api/path';
const executableDirPath = await executableDir();
```

#### Since

1.0.0

* * *

### extname()

```ts
function extname(path): Promise<string>;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L784](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L784)

Returns the extension of the `path`.

#### Parameters

| Parameter | Type |
| --- | --- |
| `path` | `string` |

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`string`\>

#### Example

```typescript
import { extname } from '@tauri-apps/api/path';
const ext = await extname('/path/to/file.html');
assert(ext === 'html');
```

#### Since

1.0.0

* * *

### fontDir()

```ts
function fontDir(): Promise<string>;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L424](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L424)

Returns the path to the user’s font directory.

Platform-specific

-   **Android:** Unsupported. The [BaseDirectory.Font](https://v2.tauri.app/reference/javascript/api/namespacepath/#font) variant does not exist there and the call rejects.
    
-   **Linux:** Resolves to `$XDG_DATA_HOME/fonts` or `$HOME/.local/share/fonts`.
    
-   **macOS:** Resolves to `$HOME/Library/Fonts`.
    
-   **Windows:** Not supported.
    

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`string`\>

#### Example

```typescript
import { fontDir } from '@tauri-apps/api/path';
const fontDirPath = await fontDir();
```

#### Since

1.0.0

* * *

### homeDir()

```ts
function homeDir(): Promise<string>;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L446](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L446)

Returns the path to the user’s home directory.

Platform-specific

-   **Linux:** Resolves to `$HOME`.
-   **macOS:** Resolves to `$HOME`.
-   **Windows:** Resolves to `{FOLDERID_Profile}`.

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`string`\>

#### Example

```typescript
import { homeDir } from '@tauri-apps/api/path';
const homeDirPath = await homeDir();
```

#### Since

1.0.0

* * *

### isAbsolute()

```ts
function isAbsolute(path): Promise<boolean>;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L814](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L814)

Returns whether the path is absolute or not.

#### Parameters

| Parameter | Type |
| --- | --- |
| `path` | `string` |

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`boolean`\>

#### Example

```typescript
import { isAbsolute } from '@tauri-apps/api/path';
assert(await isAbsolute('/home/tauri'));
```

#### Since

1.0.0

* * *

### join()

```ts
function join(...paths): Promise<string>;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L754](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L754)

Joins all given `path` segments together using the platform-specific separator as a delimiter, then normalizes the resulting path.

#### Parameters

| Parameter | Type |
| --- | --- |
| …`paths` | `string`\[\] |

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`string`\>

#### Example

```typescript
import { join, appDataDir } from '@tauri-apps/api/path';
const appDataDirPath = await appDataDir();
const path = await join(appDataDirPath, 'users', 'tauri', 'avatar.png');
```

#### Since

1.0.0

* * *

### localDataDir()

```ts
function localDataDir(): Promise<string>;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L468](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L468)

Returns the path to the user’s local data directory.

Platform-specific

-   **Linux:** Resolves to `$XDG_DATA_HOME` or `$HOME/.local/share`.
-   **macOS:** Resolves to `$HOME/Library/Application Support`.
-   **Windows:** Resolves to `{FOLDERID_LocalAppData}`.

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`string`\>

#### Example

```typescript
import { localDataDir } from '@tauri-apps/api/path';
const localDataDirPath = await localDataDir();
```

#### Since

1.0.0

* * *

### normalize()

```ts
function normalize(path): Promise<string>;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L739](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L739)

Normalizes the given `path`, resolving `'..'` and `'.'` segments and resolve symbolic links.

#### Parameters

| Parameter | Type |
| --- | --- |
| `path` | `string` |

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`string`\>

#### Example

```typescript
import { normalize, appDataDir } from '@tauri-apps/api/path';
const appDataDirPath = await appDataDir();
const path = await normalize(`${appDataDirPath}/../users/tauri/avatar.png`);
```

#### Since

1.0.0

* * *

### pictureDir()

```ts
function pictureDir(): Promise<string>;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L490](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L490)

Returns the path to the user’s picture directory.

Platform-specific

-   **Linux:** Resolves to [`xdg-user-dirs`](https://www.freedesktop.org/wiki/Software/xdg-user-dirs/)’ `XDG_PICTURES_DIR`.
-   **macOS:** Resolves to `$HOME/Pictures`.
-   **Windows:** Resolves to `{FOLDERID_Pictures}`.

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`string`\>

#### Example

```typescript
import { pictureDir } from '@tauri-apps/api/path';
const pictureDirPath = await pictureDir();
```

#### Since

1.0.0

* * *

### publicDir()

```ts
function publicDir(): Promise<string>;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L512](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L512)

Returns the path to the user’s public directory.

Platform-specific

-   **Linux:** Resolves to [`xdg-user-dirs`](https://www.freedesktop.org/wiki/Software/xdg-user-dirs/)’ `XDG_PUBLICSHARE_DIR`.
-   **macOS:** Resolves to `$HOME/Public`.
-   **Windows:** Resolves to `{FOLDERID_Public}`.

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`string`\>

#### Example

```typescript
import { publicDir } from '@tauri-apps/api/path';
const publicDirPath = await publicDir();
```

#### Since

1.0.0

* * *

### resolve()

```ts
function resolve(...paths): Promise<string>;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L724](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L724)

Resolves a sequence of `paths` or `path` segments into an absolute path.

#### Parameters

| Parameter | Type |
| --- | --- |
| …`paths` | `string`\[\] |

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`string`\>

#### Example

```typescript
import { resolve, appDataDir } from '@tauri-apps/api/path';
const appDataDirPath = await appDataDir();
const path = await resolve(appDataDirPath, '..', 'users', 'tauri', 'avatar.png');
```

#### Since

1.0.0

* * *

### resolveResource()

```ts
function resolveResource(resourcePath): Promise<string>;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L565](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L565)

Resolve the path to a resource file.

#### Parameters

| Parameter | Type | Description |
| --- | --- | --- |
| `resourcePath` | `string` | The path to the resource. Must follow the same syntax as defined in `tauri.conf.json > bundle > resources`, i.e. keeping subfolders and parent dir components (`../`). |

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`string`\>

The full path to the resource.

#### Example

```typescript
import { resolveResource } from '@tauri-apps/api/path';
const resourcePath = await resolveResource('script.sh');
```

#### Since

1.0.0

* * *

### resourceDir()

```ts
function resourceDir(): Promise<string>;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L545](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L545)

Returns the path to the application’s resource directory. To resolve a resource path, see [`resolveResource`](https://v2.tauri.app/reference/javascript/api/namespacepath/#resolveresource).

## Platform-specific

Although we provide the exact path where this function resolves to, this is not a contract and things might change in the future

-   **Windows:** Resolves to the directory that contains the main executable.
-   **Linux:** When running in an AppImage, the `APPDIR` variable will be set to the mounted location of the app, and the resource dir will be `${APPDIR}/usr/lib/${exe_name}`. If not running in an AppImage, the path is `/usr/lib/${exe_name}`. When running the app from `src-tauri/target/(debug|release)/`, the path is `${exe_dir}/../lib/${exe_name}`.
-   **macOS:** Resolves to `${exe_dir}/../Resources` (inside .app).
-   **iOS:** Resolves to `${exe_dir}/assets`.
-   **Android:** Currently the resources are stored in the APK as assets so it’s not a normal file system path, we return a special URI prefix `asset://localhost/` here that can be used with the [file system plugin](https://tauri.app/plugin/file-system/),

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`string`\>

#### Example

```typescript
import { resourceDir } from '@tauri-apps/api/path';
const resourceDirPath = await resourceDir();
```

#### Since

1.0.0

* * *

### runtimeDir()

```ts
function runtimeDir(): Promise<string>;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L591](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L591)

Returns the path to the user’s runtime directory.

Platform-specific

-   **Android:** Unsupported. The [BaseDirectory.Runtime](https://v2.tauri.app/reference/javascript/api/namespacepath/#runtime) variant does not exist there and the call rejects.
    
-   **Linux:** Resolves to `$XDG_RUNTIME_DIR`.
    
-   **macOS:** Not supported.
    
-   **Windows:** Not supported.
    

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`string`\>

#### Example

```typescript
import { runtimeDir } from '@tauri-apps/api/path';
const runtimeDirPath = await runtimeDir();
```

#### Since

1.0.0

* * *

### sep()

```ts
function sep(): string;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L699](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L699)

Returns the platform-specific path segment separator:

-   `\` on Windows
-   `/` on POSIX

#### Returns

`string`

#### Since

2.0.0

* * *

### tempDir()

```ts
function tempDir(): Promise<string>;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L686](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L686)

Returns a temporary directory.

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`string`\>

#### Example

```typescript
import { tempDir } from '@tauri-apps/api/path';
const temp = await tempDir();
```

#### Since

2.0.0

* * *

### templateDir()

```ts
function templateDir(): Promise<string>;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L616](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L616)

Returns the path to the user’s template directory.

Platform-specific

-   **Android:** Unsupported. The [BaseDirectory.Template](https://v2.tauri.app/reference/javascript/api/namespacepath/#template) variant does not exist there and the call rejects.
    
-   **Linux:** Resolves to [`xdg-user-dirs`](https://www.freedesktop.org/wiki/Software/xdg-user-dirs/)’ `XDG_TEMPLATES_DIR`.
    
-   **macOS:** Not supported.
    
-   **Windows:** Resolves to `{FOLDERID_Templates}`.
    

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`string`\>

#### Example

```typescript
import { templateDir } from '@tauri-apps/api/path';
const templateDirPath = await templateDir();
```

#### Since

1.0.0

* * *

### videoDir()

```ts
function videoDir(): Promise<string>;
```

**Source**: [https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L648](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/path.ts#L648)

Returns the path to the user’s video directory.

Platform-specific

-   **Linux:** Resolves to [`xdg-user-dirs`](https://www.freedesktop.org/wiki/Software/xdg-user-dirs/)’ `XDG_VIDEOS_DIR`.
-   **macOS:** Resolves to `$HOME/Movies`.
-   **Windows:** Resolves to `{FOLDERID_Videos}`.
-   **Android:** Resolves to the app-specific Movies directory (`getExternalFilesDir(DIRECTORY_MOVIES)`), typically `.../files/Movies`. It is private to your app and removed when the app is uninstalled.
-   **iOS:** Resolves inside the app sandbox.

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`string`\>

#### Example

```typescript
import { videoDir } from '@tauri-apps/api/path';
const videoDirPath = await videoDir();
```

#### Remarks

**Breaking change on Android in `tauri` 2.12.0:** `videoDir()` and the `$VIDEO` path variable used to resolve to external _cache_ storage (`.../cache`) and now resolve to the app-specific Movies directory (`.../files/Movies`). Files written to the old location are not found at the new one, so migrate them or update your path assumptions.

#### Since

1.0.0
