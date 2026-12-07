---
name: tauridoc-plugins-storage
description: Tauri v2 data storage plugins - fs (tauri-plugin-fs, @tauri-apps/plugin-fs readTextFile, writeTextFile, readFile, open, mkdir, readDir, exists, stat, watch, BaseDirectory, fs:scope, $APPDATA/$HOME path variables, forbidden path errors), store (tauri-plugin-store key-value JSON store, load, LazyStore, autoSave, StoreExt), sql (tauri-plugin-sql with sqlx SQLite/MySQL/PostgreSQL, Database.load, execute, select, migrations, preload), stronghold (tauri-plugin-stronghold encrypted secret vault, argon2) and persisted-scope (remember fs/asset scopes across restarts). Use whenever a Tauri app needs to read or write files, persist settings or app state, use a local database, store secrets or keys, or keep user-granted file access - including fixing fs forbidden path / not allowed on the configured scope errors, Android storage and iOS PrivacyInfo requirements.
---

# Tauri v2 storage plugins

Five official plugins cover persistence in Tauri v2. `fs` exposes file and directory operations to the frontend, guarded by path scopes; `store` is a persistent key-value store saved as a JSON file in the app data dir; `sql` connects the frontend to SQLite, MySQL or PostgreSQL through sqlx; `stronghold` keeps secrets in an encrypted IOTA Stronghold vault; `persisted-scope` saves fs and asset scopes so access granted at runtime survives a restart. Each needs its crate registered in `src-tauri/src/lib.rs`, the npm guest package (except persisted-scope, which is Rust-only), and permissions in a capability file - all potentially dangerous commands are blocked by default. Every plugin requires Rust 1.77.2+.

## Related skills

- **tauridoc-security** - capabilities, permissions and command scopes in depth; asset protocol scope.
- **tauridoc-js-api** - `@tauri-apps/api/path` (`appDataDir`, `join`, `BaseDirectory` values) used with fs, stronghold.
- **tauridoc-ipc** - managed state in Rust as an alternative to a persisted store; custom commands doing file I/O with `std::fs`.
- **tauridoc-plugins-system** - dialog plugin (file pickers whose paths you then read with fs).
- **tauridoc-plugins-network** - upload/download files to and from disk over HTTP.
- **tauridoc-resources** - reading bundled resources (`$RESOURCE`, `BaseDirectory.Resource`).
- **tauridoc-config** - `plugins` section of `tauri.conf.json` (`plugins.fs`, `plugins.sql`).

## Which plugin do I need?

| Need | Plugin | Documented support |
| --- | --- | --- |
| Read/write arbitrary files or directories from the frontend, watch for changes | `fs` | Full on Windows, Linux, macOS; Partial on Android and iOS (access restricted to the app folder by default) |
| Do file I/O from Rust | none - use `std::fs` / `tokio::fs` (fs plugin's Rust API only manages scopes) | - |
| Settings, preferences, small app state as key-value JSON | `store` | Full on Windows, Linux, macOS, Android, iOS |
| Relational data, queries, schema migrations | `sql` (pick `sqlite`, `mysql` or `postgres` feature) | Full on all five |
| Passwords, tokens, private keys, encrypted records | `stronghold` | Full on all five |
| Keep fs/asset scope grants (e.g. folders the user picked) after restart | `persisted-scope` together with `fs` | Full on all five |

## Common setup pattern

Automatic: `npm run tauri add fs` (swap in `store`, `sql`, `stronghold`, `persisted-scope`; or `yarn run tauri add`, `pnpm tauri add`, `deno task tauri add`, `bun tauri add`, `cargo tauri add`).

Manual: `cargo add tauri-plugin-<name>` inside `src-tauri`, register in `lib.rs`, then `npm install @tauri-apps/plugin-<name>` (or `yarn add` / `pnpm add` / `deno add npm:` / `bun add`).

```rust
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .plugin(tauri_plugin_fs::init())
    .run(tauri::generate_context!())
    .expect("error while running tauri application");
}
```

## fs

- Crate `tauri-plugin-fs`, npm `@tauri-apps/plugin-fs`, `tauri add fs`. Register `.plugin(tauri_plugin_fs::init())`.
- `fs:default` = `create-app-specific-dirs`, `read-app-specific-dirs-recursive`, `deny-default`: read access to AppConfig, AppData, AppLocalData, AppCache, AppLog (and `mkdir` for them), while denying the webview data folders (`$APPLOCALDATA/EBWebView` on Windows, webview paths in `$APPLOCALDATA` on Linux). Writes need extra permissions.
- **Permissions alone do not grant a scope.** `"fs:allow-exists"` with no `allow` list permits no paths and fails at runtime with `forbidden path`. Use the object form, or a global `fs:scope`:

```json
{
  "permissions": [
    "fs:default",
    {
      "identifier": "fs:allow-exists",
      "allow": [{ "path": "$HOME" }, { "path": "$HOME/**/*" }]
    }
  ]
}
```

- Scope entries are `{ "path": "..." }` globs using variables `$APPCONFIG`, `$APPDATA`, `$APPLOCALDATA`, `$APPCACHE`, `$APPLOG`, `$AUDIO`, `$CACHE`, `$CONFIG`, `$DATA`, `$LOCALDATA`, `$DESKTOP`, `$DOCUMENT`, `$DOWNLOAD`, `$EXE`, `$FONT`, `$HOME`, `$PICTURE`, `$PUBLIC`, `$RUNTIME`, `$TEMPLATE`, `$VIDEO`, `$RESOURCE`, `$TEMP`. `deny` wins over `allow`. `$X/*` covers direct children only; `$X/**/*` recurses.
- Handy bundles from the permission table: `fs:read-all`, `fs:write-all`, `fs:read-files`, `fs:write-files`, `fs:read-dirs`, `fs:read-meta`, and per-directory sets like `fs:allow-appdata-read-recursive`, `fs:allow-appdata-write-recursive`, `fs:allow-home-read`, `fs:scope-appdata-recursive`.
- Dotfiles/dotfolders (`.ssh`, `.gitignore`): give the full path or glob after the dot component, or set `"plugins": { "fs": { "requireLiteralLeadingDot": false } }` in `tauri.conf.json`.

```javascript
import { exists, BaseDirectory } from '@tauri-apps/plugin-fs';
// when using `"withGlobalTauri": true`, you may use
// const { exists, BaseDirectory } = window.__TAURI__.fs;


// Check if the `$APPDATA/avatar.png` file exists
await exists('avatar.png', { baseDir: BaseDirectory.AppData });
```

Key facts:
- Path traversal (`..`) is rejected. Paths must be relative to a `baseDir` or built with `@tauri-apps/api/path` (`path.join(await path.homeDir(), ...)`).
- API: `readTextFile`/`writeTextFile` (text), `readFile`/`writeFile` (binary `Uint8Array`), `readTextFileLines` (async iterator for large files), `create`/`open` return a `FileHandle` (always `file.close()`), `open` options `read` (default), `write`, `append`, `truncate`, `create`, `createNew`; `copyFile`/`rename` take `fromPathBaseDir` + `toPathBaseDir`; `remove` (needs `recursive: true` for non-empty dirs); `mkdir`, `readDir`, `exists`, `stat` (follows symlinks) / `lstat`, `truncate`, `size` (2.1.0+).
- `watch` (debounced, `delayMs`) and `watchImmediate` need the Cargo feature: `tauri-plugin-fs = { version = "2.0.0", features = ["watch"] }`. Directory watches are non-recursive unless `recursive: true`.
- Rust side: the plugin only manages scopes - `app.fs_scope()` via `tauri_plugin_fs::FsExt` (`allow_directory`, `allowed`). Do file I/O with `std::fs`/`tokio::fs`.
- Platforms: Full support on Windows, Linux, macOS, but no write access to `$RESOURCES` on Linux/macOS; on Windows, MSI/NSIS `perMachine`/`both` installs need admin to write there. Partial support on Android/iOS: access is restricted to the Application folder by default.
- Android: audio, cache, documents, downloads, picture, public or video dirs need `READ_EXTERNAL_STORAGE`/`WRITE_EXTERNAL_STORAGE` in `gen/android/app/src/main/AndroidManifest.xml`.
- iOS: create `src-tauri/gen/apple/PrivacyInfo.xcprivacy` declaring `NSPrivacyAccessedAPICategoryFileTimestamp` with reason `C617.1` ([examples/ios-PrivacyInfo.xcprivacy](examples/ios-PrivacyInfo.xcprivacy)). Security-scoped URLs (file picker results) are handled automatically; `startAccessingSecurityScopedResource`/`stopAccessingSecurityScopedResource` (2.5.0+) exist for manual control.

## store

- Crate `tauri-plugin-store`, npm `@tauri-apps/plugin-store`, `tauri add store`. Register `.plugin(tauri_plugin_store::Builder::new().build())` (`Builder::default()` works too).
- `store:default` enables all operations (`allow-load`, `allow-get-store`, `allow-set`, `allow-get`, `allow-has`, `allow-delete`, `allow-clear`, `allow-reset`, `allow-keys`, `allow-values`, `allow-entries`, `allow-length`, `allow-reload`, `allow-save`).

```typescript
import { load } from '@tauri-apps/plugin-store';

const store = await load('store.json', { autoSave: false });

await store.set('some-key', { value: 5 });

const val = await store.get<{ value: number }>('some-key');
console.log(val); // { value: 5 }

await store.save();
```

Key facts:
- Path is relative to `app_data_dir`. Options are ignored if a store with that path was already created.
- `autoSave`: debounce in ms (100 ms by default) or `false`; without it, save manually or rely on save at graceful exit. Other `StoreOptions`: `defaults`, `createNew`, `overrideDefaults`, `serializeFnName`/`deserializeFnName`.
- `new LazyStore('settings.json')` loads on first access; `getStore(path)` returns an already-loaded store or `null`.
- Methods: `set`, `get`, `has`, `delete`, `clear`, `reset`, `keys`, `values`, `entries`, `length`, `reload`, `save`, `close`, `onChange`, `onKeyChange`.
- Rust: `use tauri_plugin_store::StoreExt;` then `app.store("store.json")?` - the same store instance is shared with JS. Values must be `serde_json::Value` (`json!(...)`). See [examples/store-lib.rs](examples/store-lib.rs).
- Migrating from v1/beta: `Store` becomes `LazyStore` in JS; `with_store(...)` + `insert` become `app.store(path)?` + `set`.

## sql

- Crate `tauri-plugin-sql` plus an engine feature: `cargo add tauri-plugin-sql --features sqlite` (or `mysql`, `postgres`). npm `@tauri-apps/plugin-sql`, `tauri add sql`. Register `.plugin(tauri_plugin_sql::Builder::default().build())`.
- `sql:default` = `allow-close`, `allow-load`, `allow-select` (read only). **Add `sql:allow-execute`** for INSERT/UPDATE/DDL:

```json
{
  "permissions": [
    ...,
    "sql:default",
    "sql:allow-execute",
  ]
}
```

```javascript
import Database from '@tauri-apps/plugin-sql';
// when using `"withGlobalTauri": true`, you may use
// const Database = window.__TAURI__.sql;

const db = await Database.load('sqlite:test.db');
await db.execute('INSERT INTO ...');
```

Key facts:
- Connection strings: `sqlite:test.db` (path relative to `BaseDirectory::AppConfig`), `mysql://user:password@host/test`, `postgres://user:password@host/test`.
- Placeholders follow sqlx: `$1, $2` for SQLite and PostgreSQL, `?` for MySQL.
- `execute` returns `{ rowsAffected, lastInsertId }`; `lastInsertId` is not set on Postgres - use `select` with `RETURNING id`. `select<T>` returns rows. `Database.get(path)` defers connecting until first use; `close(db?)` closes pools.
- Migrations: build `Migration { version, description, sql, kind: MigrationKind::Up }` (or `include_str!` an .sql file), register with `Builder::default().add_migrations("sqlite:mydatabase.db", migrations)`. They run when the DB is listed in `plugins.sql.preload` in `tauri.conf.json` or when JS calls `Database.load` for that connection string. Each run is inside a transaction; versions must be unique and ordered.

## stronghold

- Crate `tauri-plugin-stronghold`, npm `@tauri-apps/plugin-stronghold`, `tauri add stronghold`.
- Must be initialized with a password hash function returning exactly 32 bytes: `tauri_plugin_stronghold::Builder::with_argon2(&salt_path)` (built-in argon2, salt file in app local data - see [examples/stronghold-argon2-lib.rs](examples/stronghold-argon2-lib.rs)) or `Builder::new(|password| { ... })` with your own hash.
- Upstream bug workaround recommended in `Cargo.toml`:

```toml
[profile.dev.package.scrypt]
opt-level = 3
```

- `stronghold:default` enables non-destructive ops: `allow-create-client`, `allow-get-store-record`, `allow-initialize`, `allow-execute-procedure`, `allow-load-client`, `allow-save-secret`, `allow-save-store-record`, `allow-save`. Removal needs `stronghold:allow-remove-store-record` / `allow-remove-secret`; `allow-destroy` is separate too.
- JS flow: `Stronghold.load(vaultPath, password)` -> `loadClient(name)` (fall back to `createClient`) -> `client.getStore()` -> `store.insert(key, bytes)` / `store.get(key)` -> `stronghold.save()`. `insert` takes `number[]` bytes, `get` returns `Uint8Array | null` (use `TextEncoder`/`TextDecoder`). `client.getVault()` offers key operations (`generateBIP39`, `deriveSLIP10`, `signEd25519`, ...). Full example: [examples/stronghold.ts](examples/stronghold.ts).

## persisted-scope

- Crate `tauri-plugin-persisted-scope` only (no npm package, no permissions), `tauri add persisted-scope`. Register `.plugin(tauri_plugin_persisted_scope::init())`.
- It **must be registered after the fs plugin**, otherwise the persisted scope will not work and dev mode warns `Please make sure to register the fs plugin before the persisted-scope plugin!`.

```rs
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_fs::init()) // fs MUST BE before persisted scope!
        .plugin(tauri_plugin_persisted_scope::init())
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
```

- After setup it saves and restores fs and asset scopes automatically.

## Troubleshooting

- fs call rejects with `forbidden path` although the permission is listed: add an `allow` scope (object form or `fs:scope`); check `deny` entries and whether `/*` vs `/**/*` covers the path.
- Writing fails with `fs:default`: default is read + mkdir for app dirs only; add write permissions such as `fs:allow-appdata-write-recursive` or `fs:write-all` with a scope.
- `watch`/`watchImmediate` not working: enable the `watch` Cargo feature on `tauri-plugin-fs`.
- SQL INSERT denied: add `sql:allow-execute`. Wrong placeholder syntax: `?` only for MySQL.
- Runtime-granted folder access lost after restart: add persisted-scope after fs.
- Store changes lost on crash: enable `autoSave` or call `store.save()`.

## Reference map

| File | Read when |
| --- | --- |
| [references/plugin/file-system.md](references/plugin/file-system.md) | fs setup, Android/iOS config, all file/dir operations with code, watching, scopes and path variables, full permission table. ~1.1k lines: `grep -n '^##' references/plugin/file-system.md`; permission table starts at `## Permission Table`, scope docs at `### Scopes` near the end; grep for a specific identifier like `fs:allow-appdata-write`. |
| [references/reference/javascript/fs.md](references/reference/javascript/fs.md) | Exact fs JS signatures and option interfaces (`OpenOptions`, `WriteFileOptions`, `WatchEvent`, `FileHandle.seek`, `SeekMode`, `BaseDirectory` members). ~2k lines: `grep -n '^### ' references/reference/javascript/fs.md`. |
| [references/plugin/store.md](references/plugin/store.md) | store setup, JS and Rust usage, LazyStore, v1 migration, permissions |
| [references/reference/javascript/store.md](references/reference/javascript/store.md) | `Store`/`LazyStore` methods, `StoreOptions`, `ReloadOptions`, `load`, `getStore`, `onChange`/`onKeyChange`. ~1k lines: `grep -n '^###' references/reference/javascript/store.md`. |
| [references/plugin/sql.md](references/plugin/sql.md) | sql setup and engine features, connection strings, placeholder syntax, migrations, preload, permissions |
| [references/reference/javascript/sql.md](references/reference/javascript/sql.md) | `Database.load`/`get`, `execute`, `select`, `close`, `QueryResult` |
| [references/plugin/stronghold.md](references/plugin/stronghold.md) | stronghold setup, argon2 vs custom hash init, JS usage, permissions |
| [references/reference/javascript/stronghold.md](references/reference/javascript/stronghold.md) | `Stronghold`, `Client`, `Store`, `Vault` (BIP39, SLIP10, Ed25519), `Location` APIs. ~800 lines: `grep -n '^#####' references/reference/javascript/stronghold.md`. |
| [references/plugin/persisted-scope.md](references/plugin/persisted-scope.md) | persisted-scope setup and the fs registration-order requirement |

## Examples

- [examples/fs-capability.json](examples/fs-capability.json) - `fs:default` plus a scoped `fs:allow-exists`.
- [examples/fs-scoped-commands-capability.json](examples/fs-scoped-commands-capability.json) - per-command allow/deny scopes (`$HOME`, `$APPDATA`).
- [examples/fs-files.ts](examples/fs-files.ts) - write/read text, stream lines, open with create, mkdir, exists.
- [examples/fs-watch.ts](examples/fs-watch.ts) - `watch` and recursive `watchImmediate`.
- [examples/fs-scope-lib.rs](examples/fs-scope-lib.rs) - fs + persisted-scope registration and `fs_scope().allow_directory` from Rust.
- [examples/ios-PrivacyInfo.xcprivacy](examples/ios-PrivacyInfo.xcprivacy) - iOS privacy manifest required by fs.
- [examples/store.ts](examples/store.ts) - load, set, get, save a store from JS.
- [examples/store-lib.rs](examples/store-lib.rs) - using the store from Rust with `StoreExt`.
- [examples/sql-queries.ts](examples/sql-queries.ts) - load SQLite, parameterized execute/select, close.
- [examples/sql-migrations.rs](examples/sql-migrations.rs) - defining and registering migrations.
- [examples/sql-preload.tauri.conf.json](examples/sql-preload.tauri.conf.json) - preload a DB so migrations run at startup.
- [examples/stronghold-argon2-lib.rs](examples/stronghold-argon2-lib.rs) - stronghold init with the built-in argon2 hasher.
- [examples/stronghold.ts](examples/stronghold.ts) - open vault, create/load client, insert/read/remove a record, save.
