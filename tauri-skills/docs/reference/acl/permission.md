# Permission

Source: https://v2.tauri.app/reference/acl/permission/

Descriptions of explicit privileges of commands.

It can enable commands to be accessible in the frontend of the application.

If the scope is defined it can be used to fine grain control the access of individual or multiple commands.

**Object Properties**:

-   commands
-   description
-   identifier (required)
-   platforms
-   scope
-   version

### commands

[`Commands`](https://v2.tauri.app/reference/acl/permission/#commands)

Allowed or denied commands when using this permission.

_Default_

```json
{
  "allow": [],
  "deny": []
}
```

### description

`string` | `null`

Human-readable description of what the permission does. Tauri internal convention is to use `&lt;h4&gt;` headings in markdown content for Tauri documentation generation purposes.

### identifier

`string`

A unique identifier for the permission.

### platforms

[`Target`](https://v2.tauri.app/reference/acl/permission/#target)\[\] | `null`

Target platforms this permission applies. By default all platforms are affected by this permission.

### scope

[`Scopes`](https://v2.tauri.app/reference/acl/permission/#scopes)

Allowed or denied scoped when using this permission.

### version

`integer` | `null` minimum of `1`, formatted as `uint64`

The version of the permission.

## Definitions

### Commands

Allowed and denied commands inside a permission.

If two commands clash inside of `allow` and `deny`, it should be denied by default.

**Object Properties**:

-   allow
-   deny

##### allow

`string`\[\]

Allowed command.

**Default**: `[]`

##### deny

`string`\[\]

Denied command, which takes priority.

**Default**: `[]`

### Number

**Any of the following**:

-   `integer` formatted as `int64` Represents an \[`i64`\].
-   `number` formatted as `double` Represents a \[`f64`\].

A valid ACL number.

### Scopes

An argument for fine grained behavior control of Tauri commands.

It can be of any serde serializable type and is used to allow or prevent certain actions inside a Tauri command. The configured scope is passed to the command and will be enforced by the command implementation.

##### Example

```json
{
  "allow": [{ "path": "$HOME/**" }],
  "deny": [{ "path": "$HOME/secret.txt" }]
}
```

**Object Properties**:

-   allow
-   deny

##### allow

[`Value`](https://v2.tauri.app/reference/acl/permission/#value)\[\] | `null`

Data that defines what is allowed by the scope.

##### deny

[`Value`](https://v2.tauri.app/reference/acl/permission/#value)\[\] | `null`

Data that defines what is denied by the scope. This should be prioritized by validation logic.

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
-   [`Number`](https://v2.tauri.app/reference/acl/permission/#number) Represents a valid ACL \[`Number`\].
-   `string` Represents a \[`String`\].
-   [`Value`](https://v2.tauri.app/reference/acl/permission/#value)\[\] Represents a list of other \[`Value`\]s.
-   Represents a map of \[`String`\] keys to \[`Value`\]s. **Allows additional properties**: [`Value`](https://v2.tauri.app/reference/acl/permission/#value)

All supported ACL values.
