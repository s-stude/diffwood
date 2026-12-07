# Capability

Source: https://v2.tauri.app/reference/acl/capability/

A grouping and boundary mechanism developers can use to isolate access to the IPC layer.

It controls application windows’ and webviews’ fine grained access to the Tauri core, application, or plugin commands. If a webview or its window is not matching any capability then it has no access to the IPC layer at all.

This can be done to create groups of windows, based on their required system access, which can reduce impact of frontend vulnerabilities in less privileged windows. Windows can be added to a capability by exact name (e.g. `main-window`) or glob patterns like `*` or `admin-*`. A Window can have none, one, or multiple associated capabilities.

### Example

```json
{
  "identifier": "main-user-files-write",
  "description": "This capability allows the `main` window on macOS and Windows access to `filesystem` write related commands and `dialog` commands to enable programmatic access to files selected by the user.",
  "windows": [
    "main"
  ],
  "permissions": [
    "core:default",
    "dialog:open",
    {
      "identifier": "fs:allow-write-text-file",
      "allow": [{ "path": "$HOME/test.txt" }]
    },
  ],
  "platforms": ["macOS","windows"]
}
```

**Object Properties**:

-   description
-   identifier (required)
-   local
-   permissions (required)
-   platforms
-   remote
-   webviews
-   windows

### description

`string`

Description of what the capability is intended to allow on associated windows.

It should contain a description of what the grouped permissions should allow.

#### Example

This capability allows the `main` window access to `filesystem` write related commands and `dialog` commands to enable programmatic access to files selected by the user.

### identifier

`string`

Identifier of the capability.

#### Example

`main-user-files-write`

### local

`boolean`

Whether this capability is enabled for local app URLs or not. Defaults to `true`.

**Default**: `true`

### permissions

[`PermissionEntry`](https://v2.tauri.app/reference/acl/capability/#permissionentry)\[\] each item must be unique

List of permissions attached to this capability.

Must include the plugin name as prefix in the form of `${plugin-name}:${permission-name}`. For commands directly implemented in the application itself only `${permission-name}` is required.

#### Example

```json
[
  "core:default",
  "shell:allow-open",
  "dialog:open",
  {
    "identifier": "fs:allow-write-text-file",
    "allow": [{ "path": "$HOME/test.txt" }]
  }
]
```

### platforms

[`Target`](https://v2.tauri.app/reference/acl/capability/#target)\[\] | `null`

Limit which target platforms this capability applies to.

By default all platforms are targeted.

#### Example

`["macOS","windows"]`

### remote

[`CapabilityRemote`](https://v2.tauri.app/reference/acl/capability/#capabilityremote) | `null`

Configure remote URLs that can use the capability permissions.

This setting is optional and defaults to not being set, as our default use case is that the content is served from our local application.

> **Caution**
> 
> Make sure you understand the security implications of providing remote sources with local system access.

#### Example

```json
{
  "urls": ["https://*.mydomain.dev"]
}
```

### webviews

`string`\[\]

List of webviews that are affected by this capability. Can be a glob pattern.

The capability will be enabled on all the webviews whose label matches any of the patterns in this list, regardless of whether the webview’s window label matches a pattern in \[`Self::windows`\].

#### Example

`["sub-webview-one", "sub-webview-two"]`

### windows

`string`\[\]

List of windows that are affected by this capability. Can be a glob pattern.

If a window label matches any of the patterns in this list, the capability will be enabled on all the webviews of that window, regardless of the value of \[`Self::webviews`\].

On multiwebview windows, prefer specifying \[`Self::webviews`\] and omitting \[`Self::windows`\] for a fine grained access control.

#### Example

`["main"]`

## Definitions

### CapabilityRemote

Configuration for remote URLs that are associated with the capability.

**Object Properties**:

-   urls (required)

##### urls

`string`\[\]

Remote domains this capability refers to using the [URLPattern standard](https://urlpattern.spec.whatwg.org/).

###### Examples

-   “https://\*.mydomain.dev”: allows subdomains of mydomain.dev
-   “[https://mydomain.dev/api/](https://mydomain.dev/api/)\*”: allows any subpath of mydomain.dev/api

### Identifier

`string`

### Number

**Any of the following**:

-   `integer` formatted as `int64` Represents an \[`i64`\].
-   `number` formatted as `double` Represents a \[`f64`\].

A valid ACL number.

### PermissionEntry

**Any of the following**:

-   [`Identifier`](https://v2.tauri.app/reference/acl/capability/#identifier) Reference a permission or permission set by identifier.
-   Reference a permission or permission set by identifier and extends its scope. **Object Properties**: - allow - deny - identifier (required) ##### allow [`Value`](https://v2.tauri.app/reference/acl/capability/#value)\[\] | `null` Data that defines what is allowed by the scope. ##### deny [`Value`](https://v2.tauri.app/reference/acl/capability/#value)\[\] | `null` Data that defines what is denied by the scope. This should be prioritized by validation logic. ##### identifier [`Identifier`](https://v2.tauri.app/reference/acl/capability/#identifier) Identifier of the permission or permission set.

An entry for a permission value in a \[`Capability`\] can be either a raw permission \[`Identifier`\] or an object that references a permission and extends its scope.

### Target

**One of the following**:

-   `"macOS"` MacOS.
-   `"windows"` Windows.
-   `"linux"` Linux.
-   `"android"` Android.
-   `"iOS"` iOS.

Platform target.

### Value

**Any of the following**:

-   `null` Represents a null JSON value.
-   `boolean` Represents a \[`bool`\].
-   [`Number`](https://v2.tauri.app/reference/acl/capability/#number) Represents a valid ACL \[`Number`\].
-   `string` Represents a \[`String`\].
-   [`Value`](https://v2.tauri.app/reference/acl/capability/#value)\[\] Represents a list of other \[`Value`\]s.
-   Represents a map of \[`String`\] keys to \[`Value`\]s. **Allows additional properties**: [`Value`](https://v2.tauri.app/reference/acl/capability/#value)

All supported ACL values.
