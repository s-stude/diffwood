# Tauri V2 Skills for Claude Code

A Claude Code plugin marketplace with a single plugin, `tauri-v2-skills`. The plugin installs the full set of Tauri V2 documentation skills at once.

All skill content is based on the official Tauri V2 documentation at https://v2.tauri.app/start/. This covers Tauri 2.x only. For Tauri 1.x, see the `tauridoc-migration` skill for upgrading.

- Tauri documentation: https://v2.tauri.app/start/
- Tauri source code: https://github.com/tauri-apps/tauri

## Installation

In Claude Code:

```
/plugin marketplace add <path-or-github-repo-of-this-project>
/plugin install tauri-v2-skills@tauri-v2-skills
```

## Skills

| Skill | Covers |
| --- | --- |
| `tauridoc-architecture` | How Tauri works, core crates, TAO/WRY, process model, webviews, app size |
| `tauridoc-setup` | What Tauri is, prerequisites, desktop and mobile setup |
| `tauridoc-config` | `tauri.conf.json` / `Tauri.toml` reference and platform-specific config |
| `tauridoc-cli` | Tauri CLI commands, flags, environment variables, dependency updates |
| `tauridoc-frontend` | Integrating frontend frameworks (Vite, Next.js, Nuxt, SvelteKit, Leptos, ...) |
| `tauridoc-ipc` | Commands, events and channels between the frontend and Rust |
| `tauridoc-js-api` | The `@tauri-apps/api` JavaScript/TypeScript package |
| `tauridoc-window-ui` | Window customization, multiwindow, splashscreen, system tray, native menus |
| `tauridoc-resources` | Bundled resources, sidecars and app icons |
| `tauridoc-security` | Security model, capabilities, permissions, scopes, CSP |
| `tauridoc-plugins-desktop` | Official app-integration plugins (opener, deep-link, single-instance, autostart, global-shortcut, window-state, ...) |
| `tauridoc-plugins-system` | Official system-integration plugins (shell, process, os, clipboard-manager, notification, ...) |
| `tauridoc-plugins-storage` | Storage plugins (fs, store, sql, ...) |
| `tauridoc-plugins-network` | Networking plugins (http, websocket, upload, ...) |
| `tauridoc-plugins-mobile` | Mobile-only plugins for Android and iOS |
| `tauridoc-plugin-development` | Writing your own Tauri plugin |
| `tauridoc-testing` | Mocked IPC unit tests and WebDriver end-to-end tests |
| `tauridoc-debugging` | Debugging the Rust core and the webview, IDE setup, Linux WebKitGTK issues |
| `tauridoc-code-signing` | Code signing and notarization for all platforms |
| `tauridoc-distribute` | Building, bundling and shipping to users and app stores |
| `tauridoc-updater` | In-app auto-updates with the updater plugin |
| `tauridoc-migration` | Upgrading from Tauri 1.x or 2.0 beta |

## Disclaimer

This is an unofficial project and is not affiliated with the Tauri project. Tauri documentation belongs to its authors.
