# @tauri-apps/plugin-haptics

Source: https://v2.tauri.app/reference/javascript/haptics/

## Type Aliases

### ImpactFeedbackStyle

```ts
type ImpactFeedbackStyle = "light" | "medium" | "heavy" | "soft" | "rigid";
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/haptics/guest-js/bindings.ts#L76](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/haptics/guest-js/bindings.ts#L76)

* * *

### NotificationFeedbackType

```ts
type NotificationFeedbackType = "success" | "warning" | "error";
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/haptics/guest-js/bindings.ts#L82](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/haptics/guest-js/bindings.ts#L82)

## Variables

### impactFeedback

```ts
impactFeedback: (style) => Promise<Result<null, never>>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/haptics/guest-js/index.ts#L11](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/haptics/guest-js/index.ts#L11)

#### Parameters

| Parameter | Type |
| --- | --- |
| `style` | [`ImpactFeedbackStyle`](https://v2.tauri.app/reference/javascript/haptics/#impactfeedbackstyle) |

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`Result`<`null`, `never`\>>

* * *

### notificationFeedback

```ts
notificationFeedback: (type) => Promise<Result<null, never>>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/haptics/guest-js/index.ts#L12](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/haptics/guest-js/index.ts#L12)

#### Parameters

| Parameter | Type |
| --- | --- |
| `type` | [`NotificationFeedbackType`](https://v2.tauri.app/reference/javascript/haptics/#notificationfeedbacktype) |

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`Result`<`null`, `never`\>>

* * *

### selectionFeedback

```ts
selectionFeedback: () => Promise<Result<null, never>>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/haptics/guest-js/index.ts#L13](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/haptics/guest-js/index.ts#L13)

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`Result`<`null`, `never`\>>

* * *

### vibrate

```ts
vibrate: (duration) => Promise<Result<null, never>>;
```

**Source**: [https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/haptics/guest-js/index.ts#L10](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/haptics/guest-js/index.ts#L10)

#### Parameters

| Parameter | Type |
| --- | --- |
| `duration` | `number` |

#### Returns

[`Promise`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise)<`Result`<`null`, `never`\>>
