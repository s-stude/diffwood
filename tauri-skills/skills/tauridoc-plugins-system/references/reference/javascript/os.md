# @tauri-apps/plugin-os

Source: https://v2.tauri.app/reference/javascript/os/

Provides operating system-related utility methods and properties.

## Type Aliases

### Arch

```ts
type Arch =
  | "x86"
  | "x86_64"
  | "arm"
  | "aarch64"
  | "mips"
  | "mips64"
  | "powerpc"
  | "powerpc64"
  | "riscv64"
  | "s390x"
  | "sparc64";
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/os/guest-js/index.ts#L42](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/os/guest-js/index.ts#L42)

* * *

### Family

```ts
type Family = "unix" | "windows";
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/os/guest-js/index.ts#L97](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/os/guest-js/index.ts#L97)

* * *

### OsType

```ts
type OsType = "linux" | "windows" | "macos" | "ios" | "android";
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/os/guest-js/index.ts#L40](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/os/guest-js/index.ts#L40)

* * *

### Platform

```ts
type Platform =
  | "linux"
  | "macos"
  | "ios"
  | "freebsd"
  | "dragonfly"
  | "netbsd"
  | "openbsd"
  | "solaris"
  | "android"
  | "windows";
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/os/guest-js/index.ts#L28](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/os/guest-js/index.ts#L28)

## Functions

### arch()

```ts
function arch(): Arch;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/os/guest-js/index.ts#L138](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/os/guest-js/index.ts#L138)

Returns the current operating system architecture. Possible values are `'x86'`, `'x86_64'`, `'arm'`, `'aarch64'`, `'mips'`, `'mips64'`, `'powerpc'`, `'powerpc64'`, `'riscv64'`, `'s390x'`, `'sparc64'`.

#### Returns

[`Arch`](https://v2.tauri.app/reference/javascript/os/#arch)

#### Example

```typescript
import { arch } from '@tauri-apps/plugin-os';
const archName = arch();
```

#### Since

2.0.0

* * *

### eol()

```ts
function eol(): string;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/os/guest-js/index.ts#L62](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/os/guest-js/index.ts#L62)

Returns the operating system-specific end-of-line marker.

-   `\n` on POSIX
-   `\r\n` on Windows

#### Returns

`string`

#### Since

2.0.0

* * *

### exeExtension()

```ts
function exeExtension(): string;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/os/guest-js/index.ts#L152](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/os/guest-js/index.ts#L152)

Returns the file extension, if any, used for executable binaries on this platform. Possible values are `'exe'` and `''` (empty string).

#### Returns

`string`

#### Example

```typescript
import { exeExtension } from '@tauri-apps/plugin-os';
const exeExt = exeExtension();
```

#### Since

2.0.0

* * *

### family()

```ts
function family(): Family;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/os/guest-js/index.ts#L109](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/os/guest-js/index.ts#L109)

Returns the current operating system family. Possible values are `'unix'`, `'windows'`.

#### Returns

[`Family`](https://v2.tauri.app/reference/javascript/os/#family)

#### Example

```typescript
import { family } from '@tauri-apps/plugin-os';
const family = family();
```

#### Since

2.0.0

* * *

### hostname()

```ts
function hostname(): Promise<string | null>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/os/guest-js/index.ts#L181](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/os/guest-js/index.ts#L181)

Returns the host name of the operating system.

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`string` | `null`\>

#### Example

```typescript
import { hostname } from '@tauri-apps/plugin-os';
const hostname = await hostname();
```

* * *

### locale()

```ts
function locale(): Promise<string | null>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/os/guest-js/index.ts#L169](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/os/guest-js/index.ts#L169)

Returns a String with a `BCP-47` language tag inside. If the locale couldn’t be obtained, `null` is returned instead.

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`string` | `null`\>

#### Example

```typescript
import { locale } from '@tauri-apps/plugin-os';
const locale = await locale();
if (locale) {
   // use the locale string here
}
```

#### Since

2.0.0

* * *

### platform()

```ts
function platform(): Platform;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/os/guest-js/index.ts#L79](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/os/guest-js/index.ts#L79)

Returns a string describing the specific operating system in use. The value is set at compile time. Possible values are `'linux'`, `'macos'`, `'ios'`, `'freebsd'`, `'dragonfly'`, `'netbsd'`, `'openbsd'`, `'solaris'`, `'android'`, `'windows'`

#### Returns

[`Platform`](https://v2.tauri.app/reference/javascript/os/#platform)

#### Example

```typescript
import { platform } from '@tauri-apps/plugin-os';
const platformName = platform();
```

#### Since

2.0.0

* * *

### type()

```ts
function type(): OsType;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/os/guest-js/index.ts#L123](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/os/guest-js/index.ts#L123)

Returns the current operating system type. Returns `'linux'` on Linux, `'macos'` on macOS, `'windows'` on Windows, `'ios'` on iOS and `'android'` on Android.

#### Returns

[`OsType`](https://v2.tauri.app/reference/javascript/os/#ostype)

#### Example

```typescript
import { type } from '@tauri-apps/plugin-os';
const osType = type();
```

#### Since

2.0.0

* * *

### version()

```ts
function version(): string;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/os/guest-js/index.ts#L93](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/os/guest-js/index.ts#L93)

Returns the current operating system version.

#### Returns

`string`

#### Example

```typescript
import { version } from '@tauri-apps/plugin-os';
const osVersion = version();
```

#### Since

2.0.0
