# @tauri-apps/plugin-stronghold

Source: https://v2.tauri.app/reference/javascript/stronghold/

## Classes

### Client

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L261](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L261)

#### Constructors

##### Constructor

```ts
new Client(path, name): Client;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L265](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L265)

###### Parameters

| Parameter | Type |
| --- | --- |
| `path` | `string` |
| `name` | [`ClientPath`](https://v2.tauri.app/reference/javascript/stronghold/#clientpath-1) |

###### Returns

[`Client`](https://v2.tauri.app/reference/javascript/stronghold/#client)

#### Properties

| Property | Type | Defined in |
| --- | --- | --- |
| `name` | [`ClientPath`](https://v2.tauri.app/reference/javascript/stronghold/#clientpath-1) | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L263](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L263) |
| `path` | `string` | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L262](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L262) |

#### Methods

##### getStore()

```ts
getStore(): Store;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L280](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L280)

###### Returns

[`Store`](https://v2.tauri.app/reference/javascript/stronghold/#store)

##### getVault()

```ts
getVault(name): Vault;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L276](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L276)

Get a vault by name.

###### Parameters

| Parameter | Type | Description |
| --- | --- | --- |
| `name` | [`VaultPath`](https://v2.tauri.app/reference/javascript/stronghold/#vaultpath-1) | \- |

###### Returns

[`Vault`](https://v2.tauri.app/reference/javascript/stronghold/#vault)

* * *

### Location

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L82](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L82)

#### Constructors

##### Constructor

```ts
new Location(type, payload): Location;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L86](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L86)

###### Parameters

| Parameter | Type |
| --- | --- |
| `type` | `string` |
| `payload` | [`Record`](https://www.typescriptlang.org/docs/handbook/utility-types.html#recordkeys-type)<`string`, `unknown`\> |

###### Returns

[`Location`](https://v2.tauri.app/reference/javascript/stronghold/#location)

#### Properties

| Property | Type | Defined in |
| --- | --- | --- |
| `payload` | [`Record`](https://www.typescriptlang.org/docs/handbook/utility-types.html#recordkeys-type)<`string`, `unknown`\> | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L84](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L84) |
| `type` | `string` | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L83](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L83) |

#### Methods

##### counter()

```ts
static counter(vault, counter): Location;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L98](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L98)

###### Parameters

| Parameter | Type |
| --- | --- |
| `vault` | [`VaultPath`](https://v2.tauri.app/reference/javascript/stronghold/#vaultpath-1) |
| `counter` | `number` |

###### Returns

[`Location`](https://v2.tauri.app/reference/javascript/stronghold/#location)

##### generic()

```ts
static generic(vault, record): Location;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L91](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L91)

###### Parameters

| Parameter | Type |
| --- | --- |
| `vault` | [`VaultPath`](https://v2.tauri.app/reference/javascript/stronghold/#vaultpath-1) |
| `record` | [`RecordPath`](https://v2.tauri.app/reference/javascript/stronghold/#recordpath) |

###### Returns

[`Location`](https://v2.tauri.app/reference/javascript/stronghold/#location)

* * *

### Store

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L285](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L285)

#### Constructors

##### Constructor

```ts
new Store(path, client): Store;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L289](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L289)

###### Parameters

| Parameter | Type |
| --- | --- |
| `path` | `string` |
| `client` | [`ClientPath`](https://v2.tauri.app/reference/javascript/stronghold/#clientpath-1) |

###### Returns

[`Store`](https://v2.tauri.app/reference/javascript/stronghold/#store)

#### Properties

| Property | Type | Defined in |
| --- | --- | --- |
| `client` | [`ClientPath`](https://v2.tauri.app/reference/javascript/stronghold/#clientpath-1) | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L287](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L287) |
| `path` | `string` | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L286](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L286) |

#### Methods

##### get()

```ts
get(key): Promise<
  | Uint8Array<ArrayBufferLike>
| null>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L294](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L294)

###### Parameters

| Parameter | Type |
| --- | --- |
| `key` | [`StoreKey`](https://v2.tauri.app/reference/javascript/stronghold/#storekey) |

###### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)< | [`Uint8Array`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Uint8Array)<`ArrayBufferLike`\> | `null`\>

##### insert()

```ts
insert(
   key,
   value,
   lifetime?
): Promise<void>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L302](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L302)

###### Parameters

| Parameter | Type |
| --- | --- |
| `key` | [`StoreKey`](https://v2.tauri.app/reference/javascript/stronghold/#storekey) |
| `value` | `number`\[\] |
| `lifetime?` | [`Duration`](https://v2.tauri.app/reference/javascript/stronghold/#duration) |

###### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`void`\>

##### remove()

```ts
remove(key): Promise<
  | Uint8Array<ArrayBufferLike>
| null>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L316](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L316)

###### Parameters

| Parameter | Type |
| --- | --- |
| `key` | [`StoreKey`](https://v2.tauri.app/reference/javascript/stronghold/#storekey) |

###### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)< | [`Uint8Array`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Uint8Array)<`ArrayBufferLike`\> | `null`\>

* * *

### Stronghold

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L387](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L387)

A representation of an access to a stronghold.

#### Properties

| Property | Type | Defined in |
| --- | --- | --- |
| `path` | `string` | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L388](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L388) |

#### Methods

##### createClient()

```ts
createClient(client): Promise<Client>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L428](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L428)

###### Parameters

| Parameter | Type |
| --- | --- |
| `client` | [`ClientPath`](https://v2.tauri.app/reference/javascript/stronghold/#clientpath-1) |

###### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<[`Client`](https://v2.tauri.app/reference/javascript/stronghold/#client)\>

##### loadClient()

```ts
loadClient(client): Promise<Client>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L421](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L421)

###### Parameters

| Parameter | Type |
| --- | --- |
| `client` | [`ClientPath`](https://v2.tauri.app/reference/javascript/stronghold/#clientpath-1) |

###### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<[`Client`](https://v2.tauri.app/reference/javascript/stronghold/#client)\>

##### save()

```ts
save(): Promise<void>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L439](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L439)

Persists the stronghold state to the snapshot.

###### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`void`\>

##### unload()

```ts
unload(): Promise<void>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L415](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L415)

Remove this instance from the cache.

###### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`void`\>

##### load()

```ts
static load(path, password): Promise<Stronghold>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L405](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L405)

Load the snapshot if it exists (password must match), or start a fresh stronghold instance otherwise.

###### Parameters

| Parameter | Type | Description |
| --- | --- | --- |
| `path` | `string` | \- |
| `password` | `string` | \- |

###### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<[`Stronghold`](https://v2.tauri.app/reference/javascript/stronghold/#stronghold)\>

* * *

### Vault

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L333](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L333)

A key-value storage that allows create, update and delete operations. It does not allow reading the data, so one of the procedures must be used to manipulate the stored data, allowing secure storage of secrets.

#### Extends

-   `ProcedureExecutor`

#### Constructors

##### Constructor

```ts
new Vault(
   path,
   client,
   name
): Vault;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L340](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L340)

###### Parameters

| Parameter | Type |
| --- | --- |
| `path` | `string` |
| `client` | [`ClientPath`](https://v2.tauri.app/reference/javascript/stronghold/#clientpath-1) |
| `name` | [`VaultPath`](https://v2.tauri.app/reference/javascript/stronghold/#vaultpath-1) |

###### Returns

[`Vault`](https://v2.tauri.app/reference/javascript/stronghold/#vault)

###### Overrides

```ts
ProcedureExecutor.constructor
```

#### Properties

| Property | Type | Description | Inherited from | Defined in |
| --- | --- | --- | --- | --- |
| `client` | [`ClientPath`](https://v2.tauri.app/reference/javascript/stronghold/#clientpath-1) | \- | \- | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L336](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L336) |
| `name` | [`VaultPath`](https://v2.tauri.app/reference/javascript/stronghold/#vaultpath-1) | The vault name. | \- | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L338](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L338) |
| `path` | `string` | The vault path. | \- | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L335](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L335) |
| `procedureArgs` | [`Record`](https://www.typescriptlang.org/docs/handbook/utility-types.html#recordkeys-type)<`string`, `unknown`\> | \- | `ProcedureExecutor.procedureArgs` | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L107](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L107) |

#### Methods

##### deriveSLIP10()

```ts
deriveSLIP10(
   chain,
   source,
   sourceLocation,
   outputLocation
): Promise<Uint8Array<ArrayBufferLike>>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L145](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L145)

Derive a SLIP10 private key using a seed or key.

###### Parameters

| Parameter | Type | Description |
| --- | --- | --- |
| `chain` | `number`\[\] | The chain path. |
| `source` | `"Seed"` \| `"Key"` | The source type, either ‘Seed’ or ‘Key’. |
| `sourceLocation` | [`Location`](https://v2.tauri.app/reference/javascript/stronghold/#location) | The source location, must be the `outputLocation` of a previous call to `generateSLIP10Seed` or `deriveSLIP10`. |
| `outputLocation` | [`Location`](https://v2.tauri.app/reference/javascript/stronghold/#location) | Location of the record where the private key will be stored. |

###### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<[`Uint8Array`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Uint8Array)<`ArrayBufferLike`\>>

###### Inherited from

```ts
ProcedureExecutor.deriveSLIP10
```

##### generateBIP39()

```ts
generateBIP39(outputLocation, passphrase?): Promise<Uint8Array<ArrayBufferLike>>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L200](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L200)

Generate a BIP39 seed.

###### Parameters

| Parameter | Type | Description |
| --- | --- | --- |
| `outputLocation` | [`Location`](https://v2.tauri.app/reference/javascript/stronghold/#location) | The location of the record where the BIP39 seed will be stored. |
| `passphrase?` | `string` | The optional mnemonic passphrase. |

###### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<[`Uint8Array`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Uint8Array)<`ArrayBufferLike`\>>

###### Inherited from

```ts
ProcedureExecutor.generateBIP39
```

##### generateSLIP10Seed()

```ts
generateSLIP10Seed(outputLocation, sizeBytes?): Promise<Uint8Array<ArrayBufferLike>>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L120](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L120)

Generate a SLIP10 seed for the given location.

###### Parameters

| Parameter | Type | Description |
| --- | --- | --- |
| `outputLocation` | [`Location`](https://v2.tauri.app/reference/javascript/stronghold/#location) | Location of the record where the seed will be stored. |
| `sizeBytes?` | `number` | The size in bytes of the SLIP10 seed. |

###### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<[`Uint8Array`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Uint8Array)<`ArrayBufferLike`\>>

###### Inherited from

```ts
ProcedureExecutor.generateSLIP10Seed
```

##### getEd25519PublicKey()

```ts
getEd25519PublicKey(privateKeyLocation): Promise<Uint8Array<ArrayBufferLike>>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L223](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L223)

Gets the Ed25519 public key of a SLIP10 private key.

###### Parameters

| Parameter | Type | Description |
| --- | --- | --- |
| `privateKeyLocation` | [`Location`](https://v2.tauri.app/reference/javascript/stronghold/#location) | The location of the private key. Must be the `outputLocation` of a previous call to `deriveSLIP10`. |

###### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<[`Uint8Array`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Uint8Array)<`ArrayBufferLike`\>>

A promise resolving to the public key hex string.

###### Since

2.0.0

###### Inherited from

```ts
ProcedureExecutor.getEd25519PublicKey
```

##### insert()

```ts
insert(recordPath, secret): Promise<void>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L358](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L358)

Insert a record to this vault.

###### Parameters

| Parameter | Type |
| --- | --- |
| `recordPath` | [`RecordPath`](https://v2.tauri.app/reference/javascript/stronghold/#recordpath) |
| `secret` | `number`\[\] |

###### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`void`\>

##### recoverBIP39()

```ts
recoverBIP39(
   mnemonic,
   outputLocation,
   passphrase?
): Promise<Uint8Array<ArrayBufferLike>>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L175](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L175)

Store a BIP39 mnemonic.

###### Parameters

| Parameter | Type | Description |
| --- | --- | --- |
| `mnemonic` | `string` | The mnemonic string. |
| `outputLocation` | [`Location`](https://v2.tauri.app/reference/javascript/stronghold/#location) | The location of the record where the BIP39 mnemonic will be stored. |
| `passphrase?` | `string` | The optional mnemonic passphrase. |

###### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<[`Uint8Array`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Uint8Array)<`ArrayBufferLike`\>>

###### Inherited from

```ts
ProcedureExecutor.recoverBIP39
```

##### remove()

```ts
remove(location): Promise<void>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L374](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L374)

Remove a record from the vault.

###### Parameters

| Parameter | Type | Description |
| --- | --- | --- |
| `location` | [`Location`](https://v2.tauri.app/reference/javascript/stronghold/#location) | The record location. |

###### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`void`\>

##### signEd25519()

```ts
signEd25519(privateKeyLocation, msg): Promise<Uint8Array<ArrayBufferLike>>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L244](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L244)

Creates a Ed25519 signature from a private key.

###### Parameters

| Parameter | Type | Description |
| --- | --- | --- |
| `privateKeyLocation` | [`Location`](https://v2.tauri.app/reference/javascript/stronghold/#location) | The location of the record where the private key is stored. Must be the `outputLocation` of a previous call to `deriveSLIP10`. |
| `msg` | `string` | The message to sign. |

###### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<[`Uint8Array`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Uint8Array)<`ArrayBufferLike`\>>

A promise resolving to the signature hex string.

###### Since

2.0.0

###### Inherited from

```ts
ProcedureExecutor.signEd25519
```

## Interfaces

### AddressInfo

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L42](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L42)

#### Properties

| Property | Type | Defined in |
| --- | --- | --- |
| `peers` | [`Map`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Map)<`string`, [`PeerAddress`](https://v2.tauri.app/reference/javascript/stronghold/#peeraddress)\> | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L43](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L43) |
| `relays` | `string`\[\] | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L44](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L44) |

* * *

### ClientAccess

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L47](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L47)

#### Properties

| Property | Type | Defined in |
| --- | --- | --- |
| `cloneVaultDefault?` | `boolean` | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L52](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L52) |
| `cloneVaultExceptions?` | [`Map`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Map)<[`VaultPath`](https://v2.tauri.app/reference/javascript/stronghold/#vaultpath-1), `boolean`\> | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L53](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L53) |
| `readStore?` | `boolean` | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L54](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L54) |
| `useVaultDefault?` | `boolean` | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L48](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L48) |
| `useVaultExceptions?` | [`Map`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Map)<[`VaultPath`](https://v2.tauri.app/reference/javascript/stronghold/#vaultpath-1), `boolean`\> | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L49](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L49) |
| `writeStore?` | `boolean` | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L55](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L55) |
| `writeVaultDefault?` | `boolean` | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L50](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L50) |
| `writeVaultExceptions?` | [`Map`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Map)<[`VaultPath`](https://v2.tauri.app/reference/javascript/stronghold/#vaultpath-1), `boolean`\> | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L51](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L51) |

* * *

### ConnectionLimits

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L28](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L28)

#### Properties

| Property | Type | Defined in |
| --- | --- | --- |
| `maxEstablishedIncoming?` | `number` | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L31](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L31) |
| `maxEstablishedOutgoing?` | `number` | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L32](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L32) |
| `maxEstablishedPerPeer?` | `number` | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L33](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L33) |
| `maxEstablishedTotal?` | `number` | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L34](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L34) |
| `maxPendingIncoming?` | `number` | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L29](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L29) |
| `maxPendingOutgoing?` | `number` | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L30](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L30) |

* * *

### Duration

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L75](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L75)

A duration definition.

#### Properties

| Property | Type | Description | Defined in |
| --- | --- | --- | --- |
| `nanos` | `number` | The fractional part of this Duration, in nanoseconds. Must be greater or equal to 0 and smaller than 1e+9 (the max number of nanoseoncds in a second) | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L79](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L79) |
| `secs` | `number` | The number of whole seconds contained by this Duration. | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L77](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L77) |

* * *

### NetworkConfig

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L63](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L63)

#### Properties

| Property | Type | Defined in |
| --- | --- | --- |
| `addresses?` | [`AddressInfo`](https://v2.tauri.app/reference/javascript/stronghold/#addressinfo) | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L69](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L69) |
| `connectionsLimit?` | [`ConnectionLimits`](https://v2.tauri.app/reference/javascript/stronghold/#connectionlimits) | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L66](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L66) |
| `connectionTimeout?` | [`Duration`](https://v2.tauri.app/reference/javascript/stronghold/#duration) | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L65](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L65) |
| `enableMdns?` | `boolean` | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L67](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L67) |
| `enableRelay?` | `boolean` | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L68](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L68) |
| `peerPermissions?` | [`Map`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Map)<`string`, [`Permissions`](https://v2.tauri.app/reference/javascript/stronghold/#permissions)\> | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L70](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L70) |
| `permissionsDefault?` | [`Permissions`](https://v2.tauri.app/reference/javascript/stronghold/#permissions) | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L71](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L71) |
| `requestTimeout?` | [`Duration`](https://v2.tauri.app/reference/javascript/stronghold/#duration) | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L64](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L64) |

* * *

### PeerAddress

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L37](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L37)

#### Properties

| Property | Type | Defined in |
| --- | --- | --- |
| `known` | `string`\[\] | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L38](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L38) |
| `use_relay_fallback` | `boolean` | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L39](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L39) |

* * *

### Permissions

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L58](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L58)

#### Properties

| Property | Type | Defined in |
| --- | --- | --- |
| `default?` | [`ClientAccess`](https://v2.tauri.app/reference/javascript/stronghold/#clientaccess) | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L59](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L59) |
| `exceptions?` | [`Map`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Map)<[`VaultPath`](https://v2.tauri.app/reference/javascript/stronghold/#vaultpath-1), [`ClientAccess`](https://v2.tauri.app/reference/javascript/stronghold/#clientaccess)\> | **Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L60](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L60) |

## Type Aliases

### ClientPath

```ts
type ClientPath =
  | string
  | Iterable<number>
  | ArrayLike<number>
  | ArrayBuffer;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L7](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L7)

* * *

### RecordPath

```ts
type RecordPath =
  | string
  | Iterable<number>
  | ArrayLike<number>
  | ArrayBuffer;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L17](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L17)

* * *

### StoreKey

```ts
type StoreKey =
  | string
  | Iterable<number>
  | ArrayLike<number>
  | ArrayBuffer;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L22](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L22)

* * *

### VaultPath

```ts
type VaultPath =
  | string
  | Iterable<number>
  | ArrayLike<number>
  | ArrayBuffer;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L12](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/stronghold/guest-js/index.ts#L12)
