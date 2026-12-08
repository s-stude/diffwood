# Plan: M6 — Desktop polish and packaging

Status: done (2026-12-09; User check 6 moved to the backlog) — approved by Codex (chat-012 msg-006) and the user (Open questions decided 2026-12-08). Implementation in autopilot mode with Codex review, option B; the user checks stay for the user. Updated: 2026-12-08.

Part of [roadmap](roadmap.md), phase 4 (Ship). Builds on [completed/m5b-tabs.md](completed/m5b-tabs.md) and [completed/m1-app-shell.md](completed/m1-app-shell.md) (Git prerequisite, settings store, macOS 13.3+). Mock: `docs/mocks/index.html` (key list line 54, keydown handler ~865, panel resize ~894, `switchRepo()` ~350 keeps `sidebarW`, `drawerW`, `diffMode`). Git access: [ADR-002](../adr/002-git-cli-backend.md). Branch: `m6-desktop` (made from `m5b-tabs`; M1–M5b are not merged into `master` yet).

## Validation Commands

- `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`
- in `src-tauri/`: `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test`
- `npm run tauri dev` — run the app and check by hand
- Measurement bundle (from the project root): `CARGO_TARGET_DIR=tmp/target-measure npm run tauri build -- --bundles app --features dev-options` → `src-tauri/tmp/target-measure/release/bundle/macos/<Name>.app`
- Release build (Task 6): `npm run release` → `.app` and `.dmg` in `src-tauri/target/release/bundle/`
- Bundle checks (Task 6): `codesign --verify --deep --strict <app>`, `hdiutil verify <dmg>`, `cargo tree -e features -i tauri` (no `devtools` in the normal build)
- Packaged runs with a painted window: `zsh tmp/m5a-pkg/run-front.sh <repo> <mode> <done-pattern> <log> [png] [limit-s]` (the app path in the script follows the product name after Task 5: `tmp/m6-t5/run-front.sh` and `tmp/m6-t5/run-prefs.sh` use `Diffwood.app`)

Every task runs all the commands that apply at that point. A command passes only on **exit code 0** (`echo $?`), never on a count in its output.

## Goal

Roadmap M6: "All keyboard shortcuts (see the mock key list)." "Saved preferences: panel widths, diff mode, collapsed folders (M5a keeps the diff mode for the app session)." "Product name, app icon, final bundle identifier (with a settings migration if the identifier changes)." "`.app` and `.dmg` build. Code signing and notarization are a separate decision; an unsigned build needs the 'Open anyway' step, and the release notes must say so." "Release notes state the Git prerequisite (Command Line Tools or Homebrew Git, version 2.39+)." "Done when: I can install the `.dmg` on a clean Mac (with and without Command Line Tools) and use the app or see the Git install message."

The user also asked to include the backlog items meant for M6: `docs/backlog/diff-view-settings-not-saved.md` ("The side by side / inline choice, the sidebar width and the collapsed folders of the file tree reset at each start") and `docs/backlog/app-icon-git-logo-with-fork.md` ("the Git logo combined with a fork (branch) symbol … under CC BY 3.0: a derived icon needs the attribution").

## Keep

- Read-only rule (ADR-002). **M6 adds no Git command.** All Git runs keep the isolated environment (`GIT_OPTIONAL_LOCKS=0`, `GIT_NO_LAZY_FETCH=1`).
- The Git prerequisite logic of M1 (`src-tauri/src/git/locate.rs`): candidates, the `xcode-select -p` check before `/usr/bin/git`, Git 2.39+, the two messages. M6 only tests it on a clean Mac (User check) and writes it into the release notes.
- The menu rule of M5b: our whole menu is built from `menu.rs` `spec()`, every accelerator has one owner (Rust test), ⌘W = "Close Tab", ⇧⌘W = "Close Window".
- The page keys that work today (M5b user checks): ⌘1…9; ↑ ↓ / Page Up / Page Down / Home / End / Enter / Esc in History; ↑ ↓ files and ⌥↑ ⌥↓ changes in the commit view.
- Recent repositories and the last repository: same keys, same rules, same file (`settings.json`).
- Dev options (`GITVIEW_OPEN` and the rest) never load or save settings (`store.ts` `devOpenPath`), so a check on a fixture changes no user data. Preferences follow the same rule.
- Tabs and their view state stay per app session (M5b Decision; "Saving open tabs to disk is not planned").
- CSP and the style rule of ADR-004: our code sets styles only through React (CSSOM), SVG attributes and `src/styles/app.css`; no `data:` URLs.
- Minimum macOS 13.3 (M1, user decision).

## Remove / Add

- Rust:
  - New `src-tauri/src/settings_file.rs`: the settings preflight (identifier migration, then the damaged-file guard), run in `run()` **before** `tauri::Builder` (Design → Settings file). New command `settings_status`: the preflight result, with `storeAllowed` (may the page load the plugin store this session) and the notice text.
  - New command `third_party_notices`: returns the bundled notices text (Design → Third-party notices).
  - `menu.rs`: File → "Open Repository…" (⌘O), View → "Refresh" (⌘R), Help → "Keyboard Shortcuts" (⌘/) and "Third-Party Notices" (no key); events `open-repository`, `refresh`, `show-shortcuts`, `show-notices`; About credits with the Git logo attribution.
  - A `PRODUCT_NAME` constant used by the menu, the About panel and the Git messages; a test that it equals `productName` in `tauri.conf.json`.
- Frontend:
  - `src/services/settings.ts`: a `preferences` record (schema version 1) next to the recent list (Design → Preferences).
  - New `src/app/preferences.ts`: the preferences store, its write queue and debounce.
  - `src/app/tabs.ts`: `diffMode` from the preferences, not `tabsSession`.
  - `src/app/history.ts`, `HistoryView.tsx`, `BranchExplorer.tsx`, `ChangedFiles.tsx`, `Workspace.tsx`: a resizable sidebar (one shared width, as the mock `--sb`), the saved drawer width, the saved collapsed folders and "all lanes" per repository.
  - `src/views/history/ResizeHandle.tsx`: a side option (the sidebar handle is on the right edge) and an `onEnd` callback (save on pointer up).
  - `vite.config.ts`: a small build hook that writes the output's module ids to `dist/.modules.json` (for the notices script).
  - `src/app/shortcuts.ts`: the ⌘O and ⌘R actions removed (the menu owns them); ⌘R and ⇧⌘R keep a `preventDefault` with no action, so a key that reaches the page never reloads it; ⌘1…9 stay. `App.tsx`: one listener for the three new menu events (same pattern as `close-tab`).
  - New `src/components/ShortcutsHelp.tsx`: the "Keyboard Shortcuts" panel; new `src/components/NoticesView.tsx`: the third-party notices panel; both use one modal frame `src/components/Modal.tsx` (Design → Shortcuts, focus rules).
  - New script `scripts/third-party-notices.mjs` (own code, Node built-ins only): writes `src-tauri/resources/THIRD-PARTY-NOTICES.txt`.
  - New `src/app/product.ts`: `PRODUCT_NAME` for titles and messages.
- Config and assets:
  - `src-tauri/tauri.conf.json`: `productName`, `identifier`, window `title`, `version`, `bundle.targets` `["app", "dmg"]`, `bundle.macOS.signingIdentity` `"-"` (ad-hoc), `bundle.icon` from the new icon, `bundle.resources` with `THIRD-PARTY-NOTICES.txt`.
  - `src-tauri/Info.plist` (five folder-access texts), `index.html` (`<title>`): the product name.
  - `src-tauri/icons/`: new icon files from `npm run tauri icon`; the source `src-tauri/icons/source/app-icon.svg`.
  - `package.json`: script `release` (Design → Packaging).
- Docs:
  - New `docs/release-notes.md` (requirements, install, "Open Anyway", Git prerequisite, known limits, attribution).
  - New `docs/third-party-notices.md`: how the notices file is made and checked; the Git logo attribution (CC BY 3.0).
  - `README.md`: the name, the app path and the settings folder.
  - Roadmap M6 status and plan link; Open question 1 (product name) closed by the user's answer.
  - Two backlog files removed with `git rm` by the tasks that do them: `diff-view-settings-not-saved.md` (Task 2), `app-icon-git-logo-with-fork.md` (Task 4).
- Dependency: none (no npm package, no crate). `tauri-plugin-window-state` is not added (Deferred).

## Design

### Research before the plan (agent, 2026-12-08)

Probes under `tmp/m6-probe/` (logs `build-adhoc.log`, `build-dev-adhoc.log`).

**This Mac.** Apple silicon (`uname -m` = `arm64`), macOS 15.7 (24G222), Rust target `aarch64-apple-darwin` only, Git from Xcode (`xcode-select -p` = `/Applications/Xcode.app/Contents/Developer`, `git version 2.50.1 (Apple Git-155)`), no Homebrew Git [code-trace+agent-check]. So this Mac cannot show the "without Command Line Tools" case: Xcode gives `/usr/bin/git` its developer directory. Tauri CLI 2.13.0, `tauri-plugin-store` 2.5.1, muda 0.22.2 [code-trace+agent-check].

**The current bundle is not validly signed.** The measurement bundle has only the linker's ad-hoc signature on the executable: `flags=0x20002(adhoc,linker-signed)`, `Info.plist=not bound`, `Sealed Resources=none`, and `codesign --verify --deep --strict` fails with "code has no resources but signature indicates they must be present" (exit 1) [code-trace+agent-check]. A downloaded (quarantined) copy of such a bundle is reported as damaged on Apple silicon, not as "unidentified developer", so there is no "Open Anyway" path [docs-trace: Tauri distribute docs, ad-hoc signing; inferred for the exact dialog text, not run]. With `bundle.macOS.signingIdentity: "-"` the bundler signs the executable and the bundle ad-hoc: `flags=0x10002(adhoc,runtime)`, `Info.plist entries=19`, `Sealed Resources version=2`, `codesign --verify --deep --strict` exit 0; `spctl -a -t exec -vv` says `rejected` (expected for a build that is not notarized); `hdiutil verify` of the `.dmg` exit 0 [code-trace+agent-check: `build-adhoc.log`]. The ad-hoc signature turns on the hardened runtime. The measurement bundle built the same way (`--features dev-options`, `signingIdentity "-"`) starts, paints, runs Git and the Monaco worker: `tabs-max:1` on `history-50k` logged "tabs: 1 open … diff editors 1", no CSP line, screenshot `tmp/m6-probe/adhoc.png` with the diff [code-trace+agent-check: `run-adhoc.log`]. So no entitlement is needed for WKWebView under the hardened runtime [inferred: WebKit's JIT runs in Apple's WebContent process].

**Bundle facts** (ad-hoc probe build): `GitView.app` 6.24 MiB, `GitView_0.1.0_aarch64.dmg` 3.52 MiB, executable `arm64` only, `CFBundleExecutable` `gitview`, `LSMinimumSystemVersion` 13.3 [code-trace+agent-check]. The bundler skips notarization without Apple credentials ("Warn skipping app notarization") [code-trace+agent-check: log].

**The identifier ends with `.app`.** The Tauri CLI warns at each build: "The bundle identifier "dev.gitview.app" … ends with `.app`. This is not recommended because it conflicts with the application bundle extension on macOS." [code-trace+agent-check: `build-adhoc.log`]. So the final identifier differs from today's, and M6 needs the settings migration whatever the name.

**The `.dmg` script and Finder.** `bundle_dmg.sh` arranges the `.dmg` window with AppleScript, which needs the terminal's Automation permission for Finder (a TCC prompt; the CLI's own text: "the terminal needs permission to control Finder: System Settings > Privacy & Security > Automation"). With `CI=true` the bundler passes `--skip-jenkins` and skips the AppleScript (the CLI also reads `TAURI_BUNDLER_DMG_IGNORE_CI`) [code-trace: strings in the CLI binary]. The probe ran with `CI=true`: no prompt, the `.dmg` has the app and the Applications link [code-trace+agent-check: `hdiutil` mount in Task 6].

**Settings store behavior** (`tauri-plugin-store` 2.5.1) [code-trace]:

- The store path is relative to the app data directory: `resolve(path, BaseDirectory::AppData)` (`store.rs:44`), so `~/Library/Application Support/<identifier>/settings.json`. A new identifier gives an empty store.
- Load ignores every error: `let _ = store_inner.load()` (`store.rs` `build_inner`). A file that is not valid JSON gives an empty store with no error to the page.
- At `RunEvent::Exit` the plugin saves **every store that was loaded**, whatever `autoSave` (`lib.rs:476–495`). `save()` is `fs::write` of the whole cache (`store.rs:318–323`), not a write to a temporary file and a rename.
- So today a damaged `settings.json` is replaced by `{}` (or the new values) at the next save or at exit, and its content is lost. M6 adds more writes, so the guard below comes first.
- A store that the page never loads is never saved (the exit loop walks only loaded stores). The dev-options runs (`GITVIEW_OPEN`) never load it [code-trace: `store.ts` `startup`].

**Name uses.** "GitView" is in `tauri.conf.json` (`productName`, window `title`), `menu.rs` (`spec("GitView")`, five times with the tests), `App.tsx`, `WelcomeView.tsx`, `OpeningView.tsx` (title and text), `git.ts` (9 fallback messages), `details.ts`, `fileDiff.ts`, `locate.rs:120`, `repo.rs:35, 66, 131`; outside `src/`: `src-tauri/Info.plist:6–14` (five folder-access texts that macOS shows in its permission dialog), `index.html:6` (`<title>`), `README.md` (name, app path, settings folder) [code-trace+agent-check: grep; Codex msg-004]. The Cargo package and the executable are `gitview` (internal; not shown to the user except in Activity Monitor).

**WebKit data.** The page uses no `localStorage`, `sessionStorage` or IndexedDB [code-trace+agent-check: grep], so `~/Library/WebKit/<identifier>` and `~/Library/Caches/<identifier>` hold nothing to migrate.

**About panel.** muda 0.22.2 `AboutMetadata.credits` is shown on macOS (`platform_impl/macos/mod.rs:934`) [code-trace]. So the Git logo attribution fits in the About panel.

**Agent limits.** The agent cannot press keys, click, drag, install on a clean Mac, answer Gatekeeper, or remove Command Line Tools. Those are User checks. The agent never starts a **normal** bundle on this account: it would load the user's `settings.json` and write it at exit (plugin exit save). Agent runs use the measurement bundle with `GITVIEW_OPEN`; with dev options and `GITVIEW_OPEN` the Rust preflight is skipped too (Design → Settings file, Dev runs). The one exception is the migration check of Task 5, which only reads the old file (SHA-256 before and after).

### Shortcuts

The mock key list (line 54): "⌘O open repository · ↑ ↓ move selection · Enter open commit tab · Esc close drawer or menu · ⌘W close tab · ⌘1…9 go to tab · ⌥↑ ⌥↓ previous or next change · ⌘R refresh". Every key exists today [code-trace+agent-check: `shortcuts.ts`, `useHistoryKeys.ts`, `CommitView.tsx` `useCommitKeys`, `menu.rs`]. M6 decides the owner of each one:

| Key | Today | M6 owner | Reason |
| --- | --- | --- | --- |
| ⌘O | page (`onAppKey`) | **menu** File → "Open Repository…", event `open-repository` | A menu key equivalent wins over the page in WKWebView (M5b ⌘W); the key then works whatever has focus, also inside Monaco, and the menu shows it [inferred from M5b] |
| ⌘R | page | **menu** View → "Refresh", event `refresh` | as ⌘O; no default menu item can reload the page (our menu has none) [code-trace: `menu.rs` spec] |
| ⌘W, ⇧⌘W | menu (M5b) | menu | unchanged |
| ⌘/ | — | **menu** Help → "Keyboard Shortcuts", event `show-shortcuts` | new: the list of all keys (below) |
| ⌘1…9 | page | page | works in the packaged app (M5b User check 1, 2); nine menu items would add little, and macOS apps do not list them [inferred] |
| ↑ ↓ PgUp PgDn Home End Enter Esc (History) | page | page | plain keys must not be menu accelerators: they would stop working in text fields and Monaco [inferred] |
| ↑ ↓, ⌥↑ ⌥↓ (commit view) | page (window capture) | page | M5b User check 1: they reach the handler, also inside Monaco |
| ⌘C, ⌘A, ⌘Q, ⌘H, ⌘M, ⌃⌘F | predefined menu items | unchanged | |

- **One owner.** The page actions for ⌘O and ⌘R are removed (with the menu items they would never run, and a second path would act twice if the menu ever passes the key on). `onAppKey` keeps ⌘1…9, and a `preventDefault` with no action for ⌘R and ⇧⌘R (⇧⌘R is in no menu; today's test `shortcuts.test.ts:56–60` stays for the no-reload rule) [code-trace]. The Rust spec test gains the three new accelerators (one owner each).
- **Events.** `open-repository` → `appStore.chooseAndOpen()`. `refresh` → the current history store's `refresh()` (below). `show-shortcuts`, `show-notices` → open the panel.
- `refresh` acts when a repository is open and refs are not loading (the guard of today's handler). One listener effect in `App.tsx` for all menu events, with the late-`listen` cleanup of `closeTabEvent.ts`.
- **Dialog lock** (Codex msg-004). Every open control (menu ⌘O, "Choose folder…", "Open another repository…", "Choose another folder…" of the opening screen) calls the same `chooseAndOpen`. Only an active folder dialog blocks another one: a `choosing` flag is set before `chooseFolder()` and released in `finally` when it settles, **before** `openPath()` is awaited. A pending repository open does not block ⌘O: M1 keeps ⌘O working while an open waits for folder access, and the late result of the old open is dropped (M1 Decisions, Codex msg-013; `store.test.ts:477–494`) [code-trace+agent-check].
- **Repeat.** A held ⌘R sends menu events again; `refresh()` is ignored while `loadingRefs` is set (today's page rule drops `e.repeat`). The guard keeps one refresh at a time [code-trace: `shortcuts.ts`].
- **Shortcuts panel** (Open question 4). A small centered panel over the app (not inside a view, so the `inert` rule of hidden views does not apply), title "Keyboard Shortcuts", two groups ("App": ⌘O, ⌘R, ⌘W, ⇧⌘W, ⌘1…9, ⌘/; "History": ↑ ↓, Page Up / Down, Home / End, Enter, Esc; "Commit tab": ↑ ↓ files, ⌥↑ ⌥↓ changes). The key texts come from one list in `ShortcutsHelp.tsx` that a test compares with the menu spec texts and the handlers' keys (a key added later without a row fails the test [inferred]). Esc or ✕ or ⌘/ again closes it.
- **Modal frame** (both panels; Codex msg-004):
  - Focus goes to the panel's close button on open; Tab and ⇧Tab cycle inside the panel; on close, focus returns to the element that had it (or `body` when that element is gone).
  - A full-window backdrop takes all pointer events; a click on it closes the panel. The app root behind it gets `inert` while the panel is open, so the views, Monaco and the drawer get no focus, no click and no key.
  - Page keys: `onAppKey`, `onHistoryKey` and the commit view's window-capture handler return at once while a panel is open (a `modalOpen` flag in the app store), so Esc closes only the panel (not the drawer behind it) and ⌥↑ ⌥↓ do not step changes behind it. The panel handles Esc itself.
  - Before the `modalOpen` return, `onAppKey` still calls `preventDefault` for ⌘R and ⇧⌘R (no reload), and runs no app action for either key while the panel is open (Codex msg-006).
  - Menu commands while a panel is open: ⌘/ and the notices item toggle or switch the panel; ⌘O closes the panel, then opens the dialog; ⌘R and ⌘W do nothing (the user sees the panel, not the view they would change); ⇧⌘W, ⌘Q, ⌘H, ⌘M work as always (native) [inferred: commands that change a hidden view wait].

### Preferences

**What is saved** (backlog item, roadmap, mock `switchRepo()` which keeps `sidebarW`, `drawerW`, `diffMode` across repositories):

| Preference | Scope | Default | Range | Written |
| --- | --- | --- | --- | --- |
| `diffMode` | app | `"split"` | `"split"` / `"inline"` | on change |
| `sidebarWidth` | app; one width for the branch sidebar and the commit files sidebar (mock `--sb`) | 240 | 180–420 (mock) | on pointer up |
| `drawerWidth` | app | 320 (`DRAWER_WIDTH`) | 260–560, then `drawerWidthFor` against the window (today) | on pointer up |
| `branchFolders` | per repository root | `["tags"]` (today's default) | byte budget below | debounced |
| `drawerFolders` (drawer file tree) | per repository root | `[]` | byte budget below | debounced |
| `commitFolders` (commit tab file tree: the default for a new tab) | per repository root | `[]` | byte budget below | debounced |
| `allLanes` (graph column) | per repository root | `false` | boolean | on change |

- **Commit tab folders** (backlog item: "the collapsed folders of the file tree"; Codex msg-004). Each open tab keeps its own `collapsed` set (M5b). A new tab starts with a copy of the repository's `commitFolders`. A toggle in any commit tab changes that tab's set and writes the same toggle into `commitFolders` (add on collapse, remove on expand), so the next new tab and the next app start begin with the folders the user last collapsed or opened. Keys are the folder paths of `fileTree.ts`, so a folder that a commit does not have is ignored [code-trace: `tabs.ts:16, 111, 158–164`; inferred for the rule].
- **Not saved:** open tabs and their state (per session), the branch search text, the commit tab file filter. The window size and position are saved since Task 8 (user request; key `window`, outside the `preferences` record).
- **Sidebar resize** is new: today both sidebars are fixed `w-[240px]` (`BranchExplorer.tsx:167`, `ChangedFiles.tsx:71`, `Workspace.tsx:80`) [code-trace+agent-check]. `ResizeHandle` gets a side option; the sidebar handle is on the sidebar's right edge (mock `data-resize="sb"`). The width is clamped to 180–420 and to leave the main area at least `TABLE_MIN` (340) + the drawer when it is open [inferred: same rule as `drawerWidthFor`].
- **Per repository** entries are keyed by the repository root (the same string as the recent list). Only roots in the recent list keep an entry (≤ 10); an entry is dropped when its root leaves the list (`removeRecent`, `clearRecent`).
- **Byte budget** (Codex msg-004: 10 roots × 1 000 keys of 20 characters is already 230 742 bytes of JSON) [code-trace+agent-check: Codex probe]. A folder key longer than 1 024 UTF-8 bytes is not saved. The `preferences` value, serialized as JSON and measured in UTF-8 bytes, stays ≤ 256 KiB: when a write would exceed it, the folder arrays of the repository opened least recently (recent-list order, last first) are emptied first, then the next one, never the current repository's; if the current repository alone is over the budget, its oldest keys (insertion order) are dropped until it fits. A test with UTF-8 and long keys checks the budget.

**Schema** (key `preferences` in `settings.json`, next to `recentRepositories` and `lastRepository`):

```ts
type Preferences = {
  version: 1;
  diffMode: "split" | "inline";
  sidebarWidth: number;
  drawerWidth: number;
  repositories: Record<string, {
    branchFolders: string[];
    drawerFolders: string[];
    commitFolders: string[];
    allLanes: boolean;
  }>;
};
```

- **Read.** `parsePreferences(raw)` checks each field alone: a wrong or missing field gets its default, the others stay (a `console.warn` names the field). Numbers are clamped to their range and rounded. A missing `preferences` key (today's files) = all defaults, no warning.
- **Newer version.** `version > 1` (a file written by a later app): read nothing from `preferences` (defaults) and never `set`, `delete` or `clear` the `preferences` key in this session, so the plugin cache keeps the newer value and its saves (also the exit save) write it back unchanged; the recent list still works [inferred; Codex msg-004 agrees].
- **Write.** One write queue for the whole file (the queue in `store.ts` moves into `settings.ts` and serves both the recent list and the preferences; today's tests for changes during the load, overlapping writes and stale save errors stay, plus mixed preference and recent-list writes): `set` goes to the plugin store at once (so the plugin's exit save has the newest values), `save()` runs after a 500 ms debounce, and at most one `save()` runs at a time. Pointer-up and toggle writes use the same path. A failed save shows the notice "Could not save settings." once (as the recent list does today).
- **Dev options.** With `GITVIEW_OPEN` (debug and `dev-options` builds), preferences are defaults in memory and never loaded or saved (the `devOpenPath` rule).
- **Store not allowed.** When `settings_status.storeAllowed` is false (preflight failure, below), the page never constructs the `LazyStore`: recent list and preferences live in memory for the session, and the notice says that changes will not be saved.
- **Apply.** The app loads preferences in `startup()` with the recent list, before the first repository open, so the first frame of History has the saved widths and folders (no jump). `tabs.ts` takes `diffMode` from the preferences store; `tabsSession` goes away.

### Settings file (`settings_file.rs`, Rust, before the Builder)

Both steps run in `run()` before `tauri::Builder` and before any window or plugin exists, with the identifier from `tauri::generate_context!()` (`context.config().identifier`). So no page request can load the store first [code-trace: `lib.rs` `run()` builds the context in place; the context can be made before the Builder].

- **Base directory.** The same directory Tauri gives the store (`BaseDirectory::AppData` = `<data dir>/<identifier>`; on macOS `dirs::data_dir()` = `$HOME/Library/Application Support`, with the passwd home when `HOME` is missing) [code-trace: Tauri `path/desktop.rs`, `dirs` `mac.rs`; Codex msg-004]. The preflight uses `dirs::data_dir()` through Tauri's own re-export if one exists, else the same rule in our code; a test compares it with `app.path().app_data_dir()` in a debug start log. No base directory → preflight failure (below).
- **Result.** `Preflight { store_allowed: bool, store_path: PathBuf, notice: Option<String>, damaged_copy: Option<PathBuf> }`, kept in managed state for `settings_status`. **Any** error in either step sets `store_allowed = false`: the page then never loads the plugin store, so the plugin's exit save cannot create or replace a file, and the next start retries (Codex msg-004, Major: a failed read with a writable new directory would otherwise get `{}` at exit and block the migration for ever) [code-trace: plugin `lib.rs:476–495`, `store.rs:318–322`].
- **Metadata errors are errors.** Only `ErrorKind::NotFound` means "no file"; any other error from `metadata`, `open` or `read` is a failure.
- **Dev runs.** In debug and `dev-options` builds with `GITVIEW_OPEN` set, the preflight does not run and `store_allowed = false` (the page does not load settings then anyway). `GITVIEW_SETTINGS_BASE=<dir>` (dev options only) points the preflight at a test directory under `tmp/` for end-to-end checks (run in Task 2's verification). The page opens the `LazyStore` with the absolute `store_path` from `settings_status` (the plugin joins an absolute path onto `AppData` as that path [code-trace: `store.rs:44`, `PathBuf::join` with an absolute path replaces the base; Task 1 checks it]), so preflight and store always use the same file.

**1. Migration** (only when the identifier changes; `OLD_IDENTIFIERS = ["dev.gitview.app"]`):

1. `new = <support>/<identifier>/settings.json`. If `new` exists (any content): stop, and log that an existing destination was kept. So a second start, or a start after the user has new settings, never copies again (idempotent), and an existing destination is never replaced.
2. Else, for each old identifier in order: `old = <support>/<old>/settings.json`. The first `old` that is a regular file is copied: `create_dir_all(<support>/<identifier>)`, copy to `settings.json.migrating` in the new directory, `sync_all`, rename to `settings.json`. A `settings.json.migrating` left by a crash is replaced.
3. The old directory and the old file are **never** written, renamed or deleted. The old file is opened read-only.
4. An error (no permission, disk full, a metadata error) returns a failure: `store_allowed = false`, defaults in memory, the notice "Saved settings could not be moved to the new app folder. Changes will not be saved in this session.", the path in the log. No new settings file is created, so the next start retries.
5. The copy is byte for byte: a damaged old file is copied as it is, and step 2 below handles it.

**2. Damaged-file guard** (every start):

1. Read `<support>/<identifier>/settings.json` when it exists. If it parses as a JSON **object**: stop.
2. Else copy it to `settings.damaged-<UTC yyyyMMdd-HHmmss>.json` in the same directory (created with `create_new`, so never over an existing file; a counter suffix when the name exists), `sync_all`, and read the copy back to compare its bytes. Only then `store_allowed = true` with `damaged_copy` set.
3. The page shows the notice "Saved settings could not be read. A copy is in <path>." and starts with defaults. The plugin then loads nothing (its load error is ignored) and its next save replaces the damaged file; the copy stays [code-trace: plugin behavior above].
4. Reading the file or making the copy fails: `store_allowed = false`, the notice "Saved settings could not be read or backed up. Changes will not be saved in this session." The plugin store is never loaded, so the original file stays as it is (Codex msg-004).

**Out of scope:** a write to a temporary file and a rename for the plugin's own saves (the plugin writes in place) — Deferred: the preferences byte budget bounds the file, and the guard keeps a copy of a file that a crash left broken.

### Product name, identifier, icon

- **Name** (Open question 1, the roadmap's Open question 1): the user chooses. The plan makes the name one value: `productName` in `tauri.conf.json`; Rust `PRODUCT_NAME` (the menu, About, `locate.rs` and `repo.rs` messages); TS `PRODUCT_NAME` in `src/app/product.ts` (titles, `git.ts` fallbacks, `OpeningView` text). Tests read `tauri.conf.json` and compare (Rust and TS), so the three stay equal [inferred]. The Cargo package and executable name stay `gitview` (internal) — Decision below.
- **Identifier** (Open question 2): reverse-DNS, not ending in `.app`, stable from M6 on. Recommended form: `<a domain or a GitHub account the user owns, reversed>.<name in lower case>`. The migration copies from `dev.gitview.app`. Later identifier changes add their old value to `OLD_IDENTIFIERS`.
- **Version** (Open question 3): `version` in `tauri.conf.json` and `Cargo.toml` (and `package.json`) set to the release version; About shows it.
- **Icon** (backlog item; Open question 5): a macOS-style rounded square (1024 × 1024 canvas, about 824 × 824 shape, as Apple's icon grid) [docs-trace: Apple Human Interface Guidelines, app icons]. Planned: the Git logo (Jason Long, CC BY 3.0) with a fork symbol. **Chosen (user, 2026-12-08): "A2", our own white fork symbol on a dark tile, without the Git logo** (Decisions). The agent draws two or three variants in `tmp/m6-icon/` (SVG, rendered to PNG with `rsvg-convert`, present on this Mac), shows them to the user, and the user picks one (User check). The chosen SVG goes to `src-tauri/icons/source/app-icon.svg`; `npm run tauri icon src-tauri/icons/source/app-icon-1024.png` writes all icon files; the result is checked at 16, 32, 128 and 512 px (`sips` sizes in `icon.icns` via `iconutil -c iconset`).
- **Attribution:** not needed. The chosen icon uses no Git logo, so the planned CC BY 3.0 credit (About `credits`, notices, release notes) was removed after the pick (Decisions, Task 4 part 2).

### Third-party notices (Codex msg-004)

The `.app` ships code and a font whose licenses ask for their notice with each copy: JetBrains Mono (`src/main.tsx:3–4`; SIL OFL 1.1, condition 2: the copyright and the license with each copy), Monaco, React and the other bundled JS (MIT and similar), and the Rust crates in the executable [code-trace+agent-check: Codex, installed LICENSE files; docs-trace: OFL text]. Today `dist` and the bundle have no notice file [code-trace+agent-check: Codex].

- `scripts/third-party-notices.mjs` (Node built-ins only, no new package): JS — the packages in the Vite build (a `build.rollupOptions` hook in `vite.config.ts` writes the module ids of the output to `dist/.modules.json`; the script maps them to package folders and reads `package.json` `license` and the `LICENSE*` / `NOTICE*` files); fonts — the `@fontsource` packages imported by `main.tsx`; Rust — `cargo metadata --format-version 1` (normal dependencies of the release build) with each crate's license field and `LICENSE*` files from the registry folder. It writes `src-tauri/resources/THIRD-PARTY-NOTICES.txt` (tracked, made again by `npm run notices`, checked in every Tauri build; Build order below), plus the Git logo attribution.
- A package with no license file: the script fails with its name, so the list is complete or the build stops.
- **Build order** (Codex msg-006): `beforeBuildCommand` runs the frontend build first (`npm run build`), then `npm run notices -- --check`, which compares the tracked file with the notices made from **this** build's module list and the current `cargo metadata`, and fails on a difference. Only then does Tauri compile and bundle, so direct `tauri build` runs check it too. A clean checkout needs no old `dist`. `npm run notices` (without `--check`) updates the tracked file.
- **Resource path:** `bundle.resources` maps `resources/THIRD-PARTY-NOTICES.txt` to the leaf `THIRD-PARTY-NOTICES.txt` (map form), so the file is `Contents/Resources/THIRD-PARTY-NOTICES.txt`; the command and the artifact check use that same path [code-trace: Tauri `path/mod.rs:397–413`, Codex msg-006].
- In the app: `bundle.resources` copies the file into `Contents/Resources/`; Help → "Third-Party Notices" opens a panel (the modal frame above) with the text from the command `third_party_notices` (reads the resource with `app.path().resource_dir()`), so it works offline.
- Check on the artifact (Task 6): the mounted `.dmg` app has `Contents/Resources/THIRD-PARTY-NOTICES.txt` with the JetBrains Mono OFL text, the Monaco and React MIT texts and a sample of crates (`tauri`, `serde`).

### Packaging

- `bundle.targets: ["app", "dmg"]`; `bundle.macOS.signingIdentity: "-"` (ad-hoc, research above); `minimumSystemVersion` stays `"13.3"`.
- **Architecture** (Open question 6): Apple silicon only (`aarch64`), the only target installed [code-trace+agent-check]. A universal build needs `rustup target add x86_64-apple-darwin` (a toolchain change, so it waits for the user's answer) and `--target universal-apple-darwin`.
- **Script** `npm run release` = `CI=true tauri build --bundles app,dmg`: `CI=true` skips the Finder AppleScript (no TCC prompt; the `.dmg` window is not arranged, it shows the app and the Applications link) [code-trace: bundler strings]. The `.dmg` name is `<Name>_<version>_aarch64.dmg`.
- **Signing and notarization** stay out (roadmap Deferred; Open question 7): an Apple Developer account is a cost and an outward step. With ad-hoc signing a downloaded app is blocked once; the user opens it with **System Settings → Privacy & Security → "Open Anyway"**. On macOS 15 the Control-click → Open way no longer skips the check, so the release notes give the System Settings steps [docs-trace: Apple Support "Open a Mac app from an unknown developer"; macOS Sequoia 15 release notes, Gatekeeper].
- **Checks** the agent runs on the release build (Task 6): `codesign --verify --deep --strict` exit 0; `codesign -dv` shows `Signature=adhoc` and sealed resources; `Info.plist`: `CFBundleIdentifier` = the new identifier, `CFBundleName` = the name, `LSMinimumSystemVersion` 13.3, version; `lipo -archs` = `arm64`; `hdiutil verify` exit 0; mount read-only (`hdiutil attach -nobrowse -readonly -mountpoint tmp/m6-dmg/mnt`), the app and the `Applications` link are there, `codesign --verify` of the mounted copy exit 0, detach; `cargo tree -e features -i tauri` has no `devtools` without `dev-options`; sizes recorded (gates: `.app` ≤ 15 MiB, `.dmg` ≤ 8 MiB; today 6.24 / 3.52 MiB).
- **Quarantine simulation** (agent, without starting the app): copy the `.app` to `tmp/m6-dmg/q/`, add a quarantine attribute (`xattr -w com.apple.quarantine "0083;<hex time>;Safari;"`), run `spctl -a -t exec -vv` and record its text (expected `rejected`; the `source=` text is recorded, not gated). The real dialog is User check 5 [inferred].

### Release notes (`docs/release-notes.md`)

One section per version. Version 1 contents:

- What it is: a read-only Git explorer; it never changes a repository.
- Requirements: macOS 13.3 or later on Apple silicon; Git 2.39 or later from the Xcode Command Line Tools (`xcode-select --install`) or Homebrew (`brew install git`). Without Git the app opens and shows "Git is not installed. Install the Xcode Command Line Tools (xcode-select --install) or Homebrew Git." (the text of `locate.rs`) [code-trace].
- Install: open the `.dmg`, drag the app to Applications. First start: macOS says it cannot check the app for malware; click Done; open System Settings → Privacy & Security, scroll to Security, click "Open Anyway" next to the app's name, confirm with the password or Touch ID, click "Open Anyway" again. Only once per installed version. Why: the build is not signed with an Apple Developer ID or notarized.
- Keyboard shortcuts (the panel's list).
- Known limits: from the backlog (WebContent memory with 50k commits, one detached view kept by Monaco, files with more than 1 000 changes not folded, no tab reorder, …) — one line each.
- Attribution (icon).
- Settings location: `~/Library/Application Support/<identifier>/settings.json`; the old `dev.gitview.app` folder is left in place and can be deleted by the user.

### Clean-Mac check (User check; Open question 8)

The agent cannot do it, and this Mac has Xcode, so the "without Command Line Tools" case needs another macOS. Recommended: a macOS virtual machine with **UTM** (free; Apple Virtualization on Apple silicon; installs macOS from an IPSW that UTM downloads) [docs-trace: UTM docs "macOS guest"]. Steps (also in the plan's User check 6):

1. Install UTM; create a macOS VM (UTM: Create → Virtualize → macOS 12+; UTM downloads a compatible IPSW; 4 cores, 8 GB, 64 GB disk; network "Shared Network") [docs-trace: UTM macOS guide, network guide]. Optional second VM with macOS 13.x to check the minimum.
2. Finish the macOS setup in the VM. Check in the VM's Terminal: `xcode-select -p` fails (exit 2): no Command Line Tools. **Shut the VM down**, then make a UTM clone (the "clean" state).
3. Find the gateway: in the VM, `route -n get default | grep gateway` (often `192.168.64.1`, not fixed). On this Mac, serve the bundle folder only on that address: `python3 -m http.server 8000 --bind <gateway> --directory src-tauri/target/release/bundle/dmg`. In the VM, Safari → `http://<gateway>:8000/` → download the `.dmg`. Check in the VM: `xattr -p com.apple.quarantine ~/Downloads/<file>.dmg` prints a value; without it the Gatekeeper step does not count.
4. Open the `.dmg`, drag the app to Applications, start it: the Gatekeeper dialog; do the "Open Anyway" steps of the release notes. The app opens.
5. **Without Command Line Tools:** the welcome screen opens; choose a folder → the message "Git needs the Xcode Command Line Tools. Run xcode-select --install in Terminal, then open the repository again." and no Apple install dialog from our check. (A repository folder: make one on this Mac under `tmp/m6-clean/repo`, zip it, download it in the VM the same way.)
6. **With Command Line Tools:** in the VM Terminal `xcode-select --install`, finish the install, open the repository again: History, a commit, a diff work; quit, start again: the same repository opens; saved widths and diff mode come back.
7. Optional, only when it can really be done: Homebrew Git instead of the Command Line Tools in a fresh clone. Homebrew's installer normally installs the Command Line Tools, so this case is not claimed as covered unless the VM shows `xcode-select -p` failing with `brew`'s Git working [docs-trace: Homebrew install docs; inferred].

### Measurements and gates (Task 6)

- Preferences: dragging the drawer for 2 s gives exactly 1 `save()`; 20 folder toggles in 1 s give ≤ 2 `save()` calls (tests with fake timers).
- Settings size (named fixture `tmp/m6-settings/full.json`: 10 roots, three folder arrays each filled to the byte budget with UTF-8 and 1 024-byte keys): the written `preferences` value is ≤ 256 KiB (the budget works); `parsePreferences` + load ≤ 50 ms in the test runner (recorded, not a product bound).
- Bundle: the main chunk within +5 % of M5b (378.16 kB).
- Release build: the checks and size gates in Packaging.

A gate is checked only after the numbers are in Decisions; a miss gets a fix or a recorded decision before the step is checked.

## Tasks

One task = one commit; each commit keeps the app working and the checks green. Review batches (option B): Tasks 1–3, then Tasks 4–6.

### [x] Task 1: Settings file guard and identifier migration (Rust)

#### Steps:

1. [x] `settings_file.rs`: `preflight(base, identifier, old_identifiers) -> Preflight` with the migration and the guard (Design → Settings file), pure over a base directory; `run()` calls it before the Builder with the Tauri data directory and the context identifier; the dev-run skip and `GITVIEW_SETTINGS_BASE`; the result in managed state; command `settings_status`. `OLD_IDENTIFIERS = ["dev.gitview.app"]` (no effect while the identifier is still `dev.gitview.app`: `new` exists).
2. [x] Page: `startup()` calls `settings_status` first; with `storeAllowed` false it uses a memory backend and never constructs the `LazyStore`; the notice texts.
3. [x] Tests (Rust, `tempfile`):
   - new missing, old present → new is byte-equal to old; old bytes, mode and mtime unchanged; no `.migrating` left;
   - new present (also `{}`), old present → nothing written anywhere;
   - neither present → nothing created;
   - two old identifiers → the first present one is copied;
   - a stale `settings.json.migrating` → replaced, result correct;
   - run twice → the second run writes nothing;
   - new directory not writable (permission 0o500) → failure, `store_allowed` false, old unchanged, no new file;
   - old not readable (mode 0o000) with a writable new directory → failure, `store_allowed` false, no new file; after the mode is restored, the next preflight copies it (retry works);
   - a metadata error other than NotFound (a path component that is a file) → failure, not "absent";
   - old is a directory or a symlink to a missing file → skipped;
   - guard: valid object → no copy; `{` / `[]` / `"x"` / empty file → one copy with the original bytes, `store_allowed` true, status has its path; a second damaged start with the same second → a counter suffix, no overwrite;
   - guard: the copy cannot be made (directory 0o500 with a writable damaged file) → `store_allowed` false, the original bytes unchanged;
   - frontend, full start-and-exit contract with a fake backend: `storeAllowed` false → backend `get`/`set`/`save` counts 0 through startup, opens, preference changes and the app's exit path; the notice shown; `storeAllowed` true with a damaged copy → the notice with the path, normal saves;
   - dev run: `GITVIEW_OPEN` set → preflight not called (Rust test of the decision function).

#### Verification & Tests

- All validation commands pass. Dev app start: no change to `~/Library/Application Support/dev.gitview.app/settings.json` (SHA-256 before and after, read only).

### [x] Task 2: Saved preferences

#### Steps:

1. [x] `settings.ts`: `Preferences`, `parsePreferences`, the shared write queue with the 500 ms debounce, the newer-version rule; `preferences.ts` store; `store.ts` uses the shared queue; per-repository entries follow the recent list.
2. [x] Wire: `diffMode` (tabs store), `drawerWidth` (history store; save on pointer up), the resizable shared sidebar (`ResizeHandle` side option and `onEnd`; `BranchExplorer`, `ChangedFiles`, the `Workspace` placeholder), `branchFolders`, `drawerFolders`, `commitFolders` (seed of new tabs, toggles written through), `allLanes` per repository (loaded at repository open, saved on change). `git rm docs/backlog/diff-view-settings-not-saved.md`.
3. [x] Tests:
   - parse: each field wrong alone → only that field defaults; numbers clamped and rounded; missing key → defaults, no warning; `version: 2` → defaults and no `preferences` write while the recent list still saves;
   - debounce: drag with 40 pointer moves → 1 `save()`; 20 toggles in 1 s → ≤ 2; `set` happens before the debounce ends (exit-save safety);
   - a failed save → one notice; the next good save clears it;
   - per repository: open A, collapse a folder, open B, open A → A's folders come back; `removeRecent(A)` → A's entry is gone; clear list → only the kept root's entry stays;
   - commit tab folders: collapse `src` in tab 1 → a new tab 2 starts with `src` collapsed, tab 1 and tab 2 then change independently; expand `src` in tab 2 → the next new tab starts expanded; after a restart (fake backend) a new tab starts with the saved set;
   - byte budget: UTF-8 keys and 1 024-byte keys; a key over 1 024 bytes is not saved; over 256 KiB → the least recently opened repository's folders are emptied first, never the current one's; the current one alone over → its oldest keys dropped;
   - mixed preference and recent-list writes in one queue keep the newest of both;
   - `GITVIEW_OPEN` → no load, no save (fake backend counts 0 calls);
   - sidebar: drag clamps to 180–420 and to the main area's minimum; History and the commit tab show the same width;
   - first render after startup uses the saved widths (no default frame).

#### Verification & Tests

- All validation commands pass. Measurement bundle with `GITVIEW_OPEN` (no settings load or save): screenshots of the default layout with the new sidebar handle.
- Isolated real-plugin check (the Task 1 promise, run here for the full preference path; Codex msg-006): measurement bundle **without** `GITVIEW_OPEN`, with `GITVIEW_SETTINGS_BASE=tmp/m6-settings/base` seeded with a `settings.json` (recent list pointing to `tmp/fixtures/history-50k` and preferences); a dev mode changes a width and the diff mode, the app exits, starts again and logs the loaded values: the injected file is the one read and written, and the real settings path is not touched (SHA-256 and mtime of `~/Library/Application Support/dev.gitview.app/settings.json` before and after). A failure run (an unreadable old-identifier file, mode 0o000, in the injected base) leaves that file unchanged and creates no target file at exit. The agent does not start a build that loads the real settings; the save-and-restart path is User check 2.

### [x] Task 3: Shortcuts in the menu and the shortcuts panel

#### Steps:

1. [x] `menu.rs`: "Open Repository…" ⌘O (File, first), "Refresh" ⌘R (View, first), "Keyboard Shortcuts" ⌘/ (new Help menu); events; Rust spec tests for one owner each. `shortcuts.ts`: ⌘O and ⌘R removed. `App.tsx`: the menu event listener (late-`listen` safe), the busy guard for `open-repository`.
2. [x] `Modal.tsx` (focus, backdrop, `inert` app root, `modalOpen`), `ShortcutsHelp.tsx` (Design → Shortcuts), opened by the event, closed by Esc, ✕, ⌘/, the backdrop; key handlers ignore keys while it is open. Dev mode `GITVIEW_AUTOSCROLL=menu:<event>` emits a menu event from Rust (as `tabs:…:close`).
3. [x] Tests:
   - Rust: one owner for ⌘O, ⌘R, ⌘/ and all M5b accelerators; File starts with "Open Repository…";
   - `open-repository` twice while the dialog is pending → one `chooseFolder` call; the menu event, "Choose folder…" and "Choose another folder…" share the lock; the lock is released when the dialog settles (also on an error) and before `openPath` resolves; `open-repository` during a pending startup reopen → a new dialog, and the late old result is dropped; `refresh` on the welcome screen → nothing; during `loadingRefs` → nothing;
   - a page ⌘O / ⌘R keydown → no action (the menu owns them); ⌘R and ⇧⌘R keydown still `preventDefault` (no reload); ⌘1…9 unchanged;
   - the panel lists every key of the menu spec and of the page handlers (one list, compared in the test);
   - modal frame: focus on open, Tab / ⇧Tab stay inside, focus returns on close; a click on the backdrop closes it; Esc closes only the panel with the drawer open behind it; ⌥↓ with a commit view behind it does not step; ⌘W / ⌘R events while it is open do nothing; ⌘R and ⇧⌘R keydown with the panel open still `preventDefault` and act not; ⌘O closes it and opens the dialog;
   - two mounts of the listener → one action per event.

#### Verification & Tests

- All validation commands pass. Measurement bundle: `menu:open-repository` (dialog shown, screenshot), `menu:refresh` (log of a new history session), `menu:show-shortcuts` (screenshot); the start log lists the menu tree with the new items. Real key presses are User check 1.

— Review batch 1 (Codex): Tasks 1–3. —

### [x] Task 4: App icon and About

#### Steps:

1. [x] Icon variants in `tmp/m6-icon/` (SVG and 1024 px PNG, also 32 and 16 px previews); the user picks one (User check 4, asked before this commit). The chosen SVG in `src-tauri/icons/source/`; `npm run tauri icon` for all icon files; `bundle.icon` unchanged in shape (same file names).
2. [x] About credits (attribution). Third-party notices (Design → Third-party notices): the script, the Vite module list hook, `npm run notices`, the resource in `bundle.resources`, the command `third_party_notices`, Help → "Third-Party Notices" with `NoticesView.tsx`, `docs/third-party-notices.md`. `git rm docs/backlog/app-icon-git-logo-with-fork.md`.
3. [x] Tests: Rust: the About metadata has the credits text (a spec function, as `menu::spec`); `third_party_notices` reads a resource file (test resource dir); the script on a fixture `node_modules` with one package without a license fails with its name; `--check` with no `dist` runs after a fresh frontend build (no old manifest needed); a fixture build that adds a package absent from the tracked file fails the check; the real run contains JetBrains Mono's OFL text, `monaco-editor` and `react` MIT texts, `tauri` and `serde`; the icon files exist with the sizes `tauri.conf.json` names (`sips -g pixelWidth`, a script check in the verification).

#### Verification & Tests

- All validation commands pass. Measurement bundle: Dock icon screenshot and the About panel screenshot (opened with a dev mode that calls the About item's action, if muda allows it; else User check 1).

### [x] Task 5: Product name and identifier

#### Steps:

1. [x] Apply the user's answers (Open questions 1–3): `productName`, `identifier`, window `title`, `version` (`tauri.conf.json`, `Cargo.toml`, `package.json`); `PRODUCT_NAME` in Rust and TS; all name uses (Design → research list), with `src-tauri/Info.plist`, `index.html` and `README.md`; `run-front.sh` path note in Validation Commands.
2. [x] Tests: Rust and TS compare `PRODUCT_NAME` with `tauri.conf.json`; no `GitView` left in `src/`, `src-tauri/src/`, `src-tauri/Info.plist`, `index.html` and `README.md` outside the constant and the migration notes (a grep in the verification, exit code of `! grep …`); the menu spec uses the constant; the built `Info.plist` usage texts read with `PlistBuddy` have the new name.
3. [x] Agent migration check on this Mac, once, after the user's answers: SHA-256 and mtime of `~/Library/Application Support/dev.gitview.app/settings.json` (read only); if `<support>/<new identifier>/settings.json` already exists, stop and report (it is kept, not replaced). Start the new measurement bundle **without** `GITVIEW_OPEN` but with `GITVIEW_PREFLIGHT_ONLY=1` (dev options only: run the preflight, log its result, exit before the Builder, so no store is loaded and nothing is saved at exit); then the new file exists with the same SHA-256; the old file's SHA-256 and mtime are unchanged; a second run logs "destination exists" and changes nothing. Record in Decisions.

#### Verification & Tests

- All validation commands pass, the migration check above, no `.app` warning in the build log.

### [x] Task 6: Release build, release notes, measurements, user checks

#### Steps:

1. [x] `tauri.conf.json` `bundle.targets`, `signingIdentity`; `npm run release` (frontend build, notices check, Rust build and bundle); `docs/release-notes.md` (Design → Release notes); roadmap M6 status.
2. [x] Release build and all Packaging checks, the notices file in the mounted `.dmg` app; the quarantine simulation text; measurements (Design → Measurements and gates); numbers in Decisions.
3. [x] User checks (below); record results; fixes as follow-up commits (checks 1–5 passed; check 6 moved to `docs/backlog/clean-mac-install-check.md` by the user).

#### Verification & Tests

- All validation commands pass, Packaging checks exit 0, gates recorded.
- User checks:
  - [x] 1. Keys (measurement bundle with `GITVIEW_KEYLOG=1`, started by the agent): ⌘O on the welcome screen, with a repository open (also with the cursor in the branch search and inside a diff) and on the "Opening repository…" screen; ⌘R in History and in a commit tab; ⇧⌘R does not reload; ⌘/ opens the panel, Tab stays inside, Esc closes it and the drawer behind stays open; the menu shows ⌘O, ⌘R, ⌘W, ⇧⌘W, ⌘/; Help → Third-Party Notices shows the text; About shows the name, version 1.0.0 and the new icon (no credits text).
  - [x] 2. Preferences (release build from Task 6 on this Mac; it uses your real settings): resize the branch sidebar and the drawer, switch to inline, collapse a branch folder, a drawer folder and a folder in a commit tab, turn on "all lanes"; quit and start: all come back, and a new commit tab starts with the folder collapsed; the commit tab's sidebar has the same width as the branch sidebar.
  - [x] 3. Migration: after the first start of the renamed app, the recent list is the one you had; the old folder `dev.gitview.app` is still there.
  - [x] 4. Icon: pick a variant (Task 4) — picked 2026-12-08: "A2", the fork of variant A on a dark tile; check the Dock, Finder and ⌘Tab icon.
  - [x] 5. Install on this Mac from the `.dmg` downloaded through the browser (the local server of the clean-Mac steps, `--bind 127.0.0.1`): the Gatekeeper dialog, "Open Anyway", the app works.
  - [ ] 6. (Not done; moved to the backlog, `docs/backlog/clean-mac-install-check.md`, user decision 2026-12-09.) Clean Mac (Design → Clean-Mac check): without Command Line Tools → the Git message; with them → the app works and keeps the repository after a restart.
- How to run the user checks (prepared by the agent, 2026-12-08):
  - 1 (keys): the agent starts the measurement bundle with `GITVIEW_KEYLOG=1` when you say so (it does not load your settings). Or from the project root: `zsh tmp/m6-t5/run-front.sh $PWD/tmp/fixtures/history-50k details "never" tmp/m6-t6/keys.log "" 600`, then try the keys in the list above and close the app.
  - 2, 3 (preferences, migration): the release build `src-tauri/target/release/bundle/macos/Diffwood.app` reads `~/Library/Application Support/com.diffwood.diffwood/settings.json` (already copied from `dev.gitview.app` by the Task 5 check). Start it from Finder, do the steps, quit with ⌘Q, start again.
  - 5 (install from a download): `python3 -m http.server 8000 --bind 127.0.0.1 --directory src-tauri/target/release/bundle/dmg`, then in Safari `http://127.0.0.1:8000/` → `Diffwood_1.0.0_aarch64.dmg`; check `xattr -p com.apple.quarantine ~/Downloads/Diffwood_1.0.0_aarch64.dmg` prints a value; install and do the "Open Anyway" steps of `docs/release-notes.md`. Then stop the server (Ctrl-C).
  - 6 (clean Mac): the UTM steps in Design → Clean-Mac check; serve the same folder with `--bind <VM gateway>`.

— Review batch 2 (Codex): Tasks 4–6. —

### [x] Task 7: Repository menu shows name and path (user request during User check 2)

The user: "repository switch dropdown from navbar top cuts long paths and is unclear which one to select". User choice (2026-12-08): "Name + path, wider".

#### Steps:

1. [x] `RepositorySelector.tsx`: each recent row shows the folder name (bold) and its parent path below (11 px, grey) so its start and end stay visible (after the batch 3 review: two spans — the start cut at its end, the parent's last folder up to 70 % of the line and cut at its start; first version: `middleTruncate`, 80 characters); the menu is `min(560px, 100vw − 24px)` wide; the title-bar button shows the folder name, with the full path as tooltip and accessible name. `paths.ts`: `splitPath`, `middleTruncate`.
2. [x] Tests: `splitPath`, `middleTruncate` (also non-ASCII); a long-path row shows the name, both ends of the parent and "…", and keeps the full path as accessible name and the root as tooltip.

#### Verification & Tests

- All validation commands pass. The user looks at the menu again (User check 2).

### [x] Task 8: Window size and position saved (user request during User check 2)

The user: "other settings remember except window size". User choice (2026-12-08): "Add to M6 now" — own code, no new crate (the Deferred item "Window size and position" moves here).

#### Steps:

1. [x] Rust: key `window` (`{ x, y, width, height }` in logical points) in the same `settings.json`, through the store plugin's Rust API on the same absolute `store_path`, only when `store_allowed`; restore in `setup` (size at least the window minimum; the position only when the window then lies at least 100 × 100 points on a current monitor, else centered); on `Resized` / `Moved` set the value in the store cache (no `save()`: the page's debounced saves and the plugin's exit save write it); not while full screen or minimized. Dev options: `GITVIEW_WINDOW` wins over the saved value; with `GITVIEW_OPEN` nothing is read or written.
2. [x] Tests: Rust unit tests of parsing (wrong fields → no restore), the visibility rule (off-screen, partly visible, second monitor), the minimum size; a packaged check with `GITVIEW_SETTINGS_BASE`: a seeded `window` value is restored (start log), and a size set by `GITVIEW_WINDOW` is in the file after a normal exit.

#### Verification & Tests

- All validation commands pass, the packaged check; the user re-checks (User check 2: quit and start keeps the window size and position).

— Review batch 3 (Codex): Tasks 7–8. —

## Decisions

- User answers to the Open questions (2026-12-08). The user answered "diffwood.com" for questions 1–2; the dispatcher session read it as: **product name "Diffwood"** (Q1) and **bundle identifier `com.diffwood.diffwood`** (Q2, the reverse domain of diffwood.com plus the name in lower case). This reading is easy to change before Task 5 (one value each). Whether the user owns diffwood.com is not checked (outward). Q3–Q8: the recommended answers — version `1.0.0`; the shortcuts panel; 2–3 icon variants, the user picks one; Apple silicon only; no Developer ID signing or notarization in M6 (ad-hoc signed, "Open Anyway" steps); clean-Mac test in a UTM VM. User (dispatcher's reading for Q1–Q2).
- Implementation: autopilot mode (agent-pairing:autopilot-developer) in a new session, Codex peer-chat review, option B (Tasks 1–3, then 4–6); user checks (icon pick, clean-Mac test, keys, preferences, install) stay for the user. User, 2026-12-08.
- Branch `m6-desktop` from `m5b-tabs`; merging M1–M5b into `master` waits for the user. Agent, 2026-12-08.
- M6 adds no Git command [code-trace: Design]. Agent.
- Ad-hoc signing (`signingIdentity: "-"`) for the unsigned build: without it the bundle fails `codesign --verify --deep --strict`, and a downloaded copy would not get the "Open Anyway" path [code-trace+agent-check: probe]. Agent.
- The identifier changes in M6 whatever the name, because the CLI warns about `.app` at the end [code-trace+agent-check: build log]; so the migration is needed. Agent.
- Migration and the damaged-file guard run in Rust before the Builder, because the store plugin ignores load errors and saves every loaded store at exit [code-trace: plugin 2.5.1]. Agent.
- ⌘O and ⌘R move to the menu, ⌘1…9 and plain keys stay page keys [inferred from M5b ⌘W; M5b user checks]. Agent.
- The Cargo package and executable stay `gitview`: not shown in the UI, and a rename touches the crate name, the library name and the dev scripts [inferred]. Agent.
- Codex plan review round 1 (chat-012 msg-004), all accepted after checking them [code-trace+agent-check: plugin `lib.rs:476–495`; M1 Decisions ⌘O during an open, `store.test.ts:477–494`; `Info.plist:6–14`, `index.html:6`, `README.md`]: (Major) a preflight failure must stop the store from loading → `store_allowed`, memory-only session, retry next start; (Major) the open guard must not block ⌘O during a pending open → a dialog lock released when the dialog settles; (Major) the commit tab file tree folders were not saved → `commitFolders` as the default for new tabs; (Major) the artifact needs the third-party notices → generated notices file in the bundle and a Help panel; (Minor) settings size claims → byte budget with an eviction rule and a fixture; (Minor) rename list → `Info.plist`, `index.html`, README; (Minor) the panel's focus and key rules → modal frame; ⇧⌘R no-reload kept; (Minor) dev runs and preflight → skip with `GITVIEW_OPEN`, `GITVIEW_SETTINGS_BASE`, `GITVIEW_PREFLIGHT_ONLY`. Peer.
- Task 1 implementation (agent, 2026-12-08):
  - The preflight computes the folder with our own copy of the `dirs` rule (`settings_file::support_dir`: `$HOME/Library/Application Support`, passwd home when `HOME` is missing or empty), because Tauri does not re-export `dirs` and the path resolver exists only after the Builder [code-trace: `tauri-2.13.0/src/path/desktop.rs:251–257`, `dirs-7.0.0/src/mac.rs:12`, `dirs-sys-0.5.0/src/lib.rs:33–37`]. Our config has no `appDirectoriesOverride` [code-trace+agent-check: `tauri.conf.json`]. The measurement bundle logs both values at start: "preflight folder …/Application Support/dev.gitview.app; tauri app data …/Application Support/dev.gitview.app; same true" [agent-check: `tmp/m6-t1/run-open.log`]. Agent.
  - An absolute store path replaces the plugin base: Tauri's `resolve_path` uses `PathBuf::push` (`path/mod.rs:396–411`), which replaces the base with an absolute path (Rust test `an_absolute_store_path_replaces_the_plugin_base`) [code-trace+agent-check]. The page passes `storePath` to `LazyStore`, and `getStore()` throws (the backend rejects) when no allowed status was received, so the plugin store is never constructed then (test `never constructs the plugin store before an allowed status`) [agent-check]. Agent.
  - The existence check of the destination uses `symlink_metadata` (any entry, also a dangling symlink, counts as "exists", so it is never replaced); the old file uses `metadata` (a symlink to a missing file is skipped; a folder is skipped). The old file is read into memory before the new folder is created, so an unreadable old file leaves no new folder or file [code-trace+agent-check: tests]. Agent.
  - The damaged-copy name is `settings.damaged-<UTC yyyyMMdd-HHmmss>.json`, then `-1`, `-2`, … (at most 1 000 tries); the UTC stamp uses Howard Hinnant's days-to-civil algorithm (no new crate; tests against `date -u`) [agent-check]. Agent.
  - With `GITVIEW_OPEN` (dev options) the preflight returns `storeAllowed: false` with no notice and the page does not ask for the status (the `devOpenPath` branch runs first) [code-trace+agent-check: store test `GITVIEW_OPEN skips the status and the store`]. A `settings_status` call that fails or returns a wrong shape counts as "not allowed" with the guard notice [agent-check: `parseStatus` tests]. Agent.
  - Preflight log lines (`[settings] …`) go to stderr in every build: they carry only paths and error texts. Agent.
  - Checks: Rust 22 new tests (all plan cases, plus "the same identifier is never its own source", "a migrated damaged file is copied by the guard", "no base folder"); frontend 6 new tests. `npm test` 385 passed / 2 skipped; `cargo test` 201 passed / 5 ignored; lint, typecheck, build (main chunk 379.16 kB), fmt, clippy exit 0. Measurement bundle: `GITVIEW_PREFLIGHT_ONLY=1 GITVIEW_SETTINGS_BASE=tmp/m6-t1/base` with `{ damaged` → one copy `settings.damaged-20261208-190717.json`, `store_allowed: true`, the notice with the path; with a valid object → no copy; `GITVIEW_OPEN` run → the real `settings.json` SHA-256, mtime and size unchanged (`tmp/m6-t1/real-before.txt` = `real-after.txt`) [agent-check]. Agent.
- Task 2 implementation (agent, 2026-12-08):
  - Placement: `settings.ts` has the raw read of the `preferences` key and the shared writer (`createSettingsWriter`); the schema, `parsePreferences`, the byte budget and the folder helpers are in `src/app/preferences.ts` (they use the width ranges of `drawerWidth.ts`, a view module that `services/` should not import). The preferences state lives in the app store next to the recent list, because both share the load, the pending-change replay, the write queue and the recent-list order that the budget and the pruning need [code-trace]. Agent.
  - The writer: `set` of each key in call order on one promise chain (so the plugin's exit save has the newest values), `save()` 500 ms after the last write, one backend call at a time; each write's promise settles after the save that includes it, so `openPath` still awaits its save as in M1. `preferences` is written only when its value changed (a recent-list change writes it only when pruning changed it), so recent-list writes are as before. The notice text is now "Could not save settings." for both [agent-check: writer and store tests]. Agent.
  - Widths: drag moves change the memory only (`previewPreferences`, the history store's `setDrawerWidth`); pointer up writes once (`ResizeHandle` `onEnd`, only when the width changed). Folder toggles and "all lanes" are written through a subscription of the history store (`historyMount.ts` `connectPrefs`) and the tab store's `onFolderToggle`; the diff mode through `onDiffMode` [code-trace+agent-check: `historyMount.test.tsx`]. Agent.
  - Budget: when the current repository alone is over the budget, keys are dropped from the front (oldest) of its longest list, in steps of 1/64 of that list, so a fit may drop up to about 1.5 % more than the exact minimum; it keeps the work to about 64 JSON measurements [code-trace; test `the current repository alone over the budget loses its oldest keys`]. Agent.
  - The sidebar width on screen is `sidebarWidthFor(saved, window.innerWidth, drawer)`: the views fill the window width, so the window width is the total [inferred]. The width style is a React `style` (CSSOM, ADR-004). Agent.
  - Pending preference changes made before the load are replayed on the loaded value (as the recent-list changes) [agent-check: store test]. With `GITVIEW_OPEN` the store is memory-only (`memoryOnly`), so nothing is queued or written [agent-check]. Agent.
  - New dev mode `GITVIEW_PREFS=set|log` (dev options) with the command `dev_exit` (`AppHandle::exit(0)`, so `RunEvent::Exit` and the plugin's exit save run): it waits for the startup, logs the loaded preferences, with `set` changes diff mode, sidebar and drawer widths and one repository entry, waits 3 s and exits. Agent.
  - Measurements: parse of the fitted full fixture (113 950 characters) 0.6 ms (≤ 50 ms); the full fixture (10 roots × 3 lists × 120 UTF-8 keys, every tenth 1 000+ bytes) is over 256 KiB and `fitBudget` brings it under, the current repository's lists unchanged; drag of 40 moves → 1 `save()`; 20 toggles in 1 s → ≤ 2 `save()` (fake timers); main chunk 386.16 kB (+2.1 % on M5b's 378.16 kB, within +5 %) [agent-check: tests and `npm run build`]. Agent.
  - Isolated real-plugin check (measurement bundle, `tmp/m6-t2/run-prefs.sh`, no `GITVIEW_OPEN`): base `tmp/m6-settings/base` seeded with the recent list of `history-50k` and `sidebarWidth 260`; run 1 `set` reopened the fixture, saved, exited with status 0; the file then had `diffMode inline`, `sidebarWidth 333`, `drawerWidth 444` and the repository entry; run 2 `log` loaded exactly these values. Failure run: a base whose `settings.json` has mode 000 → "settings guard failed … Permission denied", `allowed false`, the guard notice, `set` changed only the memory; after exit the file's mtime, size, mode and bytes were unchanged and no other file was made [agent-check: `tmp/m6-t2/prefs-*.log`]. The old-identifier variant of the failure run needs the new identifier and runs in Task 5. The real `settings.json`: SHA-256, mtime and size unchanged after all runs (`real-before.txt` = `real-after.txt`) [agent-check]. Agent.
  - Incident in the check: in the first `log` run the app exited before the script's `open` (after 1.5 s), so `open` started a second instance through Launch Services without the test environment, which loaded the real settings. It was stopped with SIGKILL after about 40 s (no exit save); the real file's SHA-256, mtime (2026-12-08 14:14) and size were unchanged. Fix: the dev mode waits 3 s before exit, and the script calls `open` only while its own process runs; the re-run had no second instance [agent-check]. Agent.
  - Checks: `npm test` 420 passed / 2 skipped (35 new: 17 `preferences.test.ts`, 5 writer, 9 store, 3 `historyMount`, 1 `Workspace` sidebar), `cargo test` 201 passed / 5 ignored; lint (2 old warnings), typecheck, build, fmt, clippy exit 0. Screenshot `tmp/m6-t2/layout.png`: the default layout with the 240 px sidebar [agent-check]. Agent.
- Task 3 implementation (agent, 2026-12-08):
  - The open panel is a small zustand store `src/app/modal.ts` (`kind`: `shortcuts` / `notices` / null; `isModalOpen()`), not a flag in the app store, so the key handlers in `views/` and `closeTabEvent.ts` need no app-store import [code-trace]. Agent.
  - Page events: one generic hook `useMenuEvents` (`src/app/menuEvents.ts`, the late-`listen` pattern of `closeTabEvent.ts`) with the handlers of `src/app/menuActions.ts`; `close-tab` keeps its own hook and now does nothing while a panel is open. In Rust one list `PAGE_EVENTS` maps a menu id to the page event of the same name; "Close Window" stays native [code-trace+agent-check: Rust test `every_custom_item_but_close_window_sends_a_page_event`]. Agent.
  - Menu layout: File → "Open Repository…" (⌘O), separator, "Close Tab", "Close Window"; View → "Refresh" (⌘R), separator, Full Screen; a new Help menu with "Keyboard Shortcuts" (⌘/). macOS adds its search field to a menu titled "Help" [inferred]. Agent.
  - `onAppKey` now has only ⌘1…9 and the ⌘R / ⇧⌘R `preventDefault` (before the panel check); the `chooseAndOpen` action is gone from it [agent-check: tests]. Agent.
  - Modal frame: the panel is a portal into `body` (outside `#root`), so `#root.inert = true` blocks the whole app and not the panel. The M5b CSS rule that hides Monaco in an inert view is now `[inert]:not(#root) .monaco-diff-editor`: with the old selector the visible diff would disappear behind the panel [code-trace: `app.css`]. Esc in the panel calls `stopPropagation` at the portal, so the window listeners (History Esc) never see it [agent-check: Modal test "Esc closes only the panel; the drawer behind stays open"]. Agent.
  - The panel list test reads the accelerators from the `spec()` part of `menu.rs` and probes `onHistoryKey` and `onAppKey` with a list of candidate keys; the commit tab group (↑ ↓, ⌥↑ ⌥↓) is checked only by the existing CommitView tests, because its handler is local to `CommitView.tsx` [code-trace]. Agent.
  - New dev mode `GITVIEW_AUTOSCROLL=menu:<event>` (Rust `dev_menu_event`, events of `PAGE_EVENTS` only): 2 s after the start, the page logs its state, Rust sends the event, and 1.5 s later the page logs the state again. Agent.
  - Checks: Rust 205 passed / 5 ignored (4 new menu tests, 1 dev mode test); `npm test` 436 passed / 2 skipped (16 new: 9 shortcuts and menu handlers and panel list, 5 Modal, 3 dialog lock, 2 menu events, 1 close-tab with a panel, 1 CommitView ⌥↓ behind a panel; 3 old page ⌘O / ⌘R tests replaced); lint (2 old warnings), typecheck, build (main chunk 390.66 kB, +3.3 % on M5b), fmt, clippy exit 0 [agent-check]. Measurement bundle on `history-50k` with `GITVIEW_OPEN`: the start log "menu: [GitView] … [File] item:open-repository item:close-tab item:close-window [Edit] … [View] item:refresh Full Screen [Window] … [Help] item:show-shortcuts; owners: CmdOrCtrl+W 1, CmdOrCtrl+Shift+W 1, CmdOrCtrl+O 1, CmdOrCtrl+R 1, CmdOrCtrl+/ 1"; `menu:show-shortcuts` → "modal shortcuts" and screenshot `tmp/m6-t3/show-shortcuts.png` (the panel over the dimmed History); `menu:refresh` → history session 2 → 3; `menu:open-repository` → the folder dialog (screenshot `tmp/m6-t3/open-repository.png`); no CSP line; the real `settings.json` unchanged [agent-check: `tmp/m6-t3/run-*.log`]. Agent.
- Codex review of batch 3 (chat-013 msg-012, `592b0d3..1530100`): approved, no Critical or Major; two Minor findings, both confirmed and fixed [code-trace+agent-check]:
  - The CSS `truncate` cut the end of the already middle-cut path, so with wide characters the path's end was clipped (Codex: 783 px of text in a 508 px box). Fix: the parent path is two spans: the start (`truncate`, cut at its end) and the parent's last folder (`shrink-0`, at most 70 % of the line, `direction: rtl` with LRM marks, so a long last folder is cut at its start); `middleTruncate` is removed. Browser check (headless Chrome, 900 × 560, probe `tmp/m6-fix3/review.html` with ten rows of the same folder name `repo`): with 90 wide characters in the parent and with plain paths, every row's last folder lies inside the row and is not cut ("inside true, cut at start false"); with an 80-wide-character last folder, it is inside the row and cut at its start, and `-end-N` stays visible; screenshots `tmp/m6-fix3/menu-wide.png`, `menu-longtail.png` [agent-check]. Peer.
  - The release notes still listed the window size as not saved, and the plan's Preferences design said "Deferred". Fix: the notes list the window size and position under saved settings (with the centering rule) and drop the limit; the plan text points to Task 8. Peer.
  - Codex answered the five window questions: one shared store resource (the plugin returns the existing resource before it applies builder options), no store when not allowed, `window` is outside the `preferences` newer-version rule as intended, the mixed-scale conversion matches tao 0.38.0 on macOS, and each `set` also emits `store://change` (no page listener, so nothing is sent) [code-trace: Codex]. Peer.
- User check 6 (clean Mac) was not done; at the branch close the user chose to file it as `docs/backlog/clean-mac-install-check.md` (with the full steps). The four ADRs stay (user: they are standing rules). User, 2026-12-09.
- User check 5 (install from a download) passed, 2026-12-09 (user: "done"). Release build of `83de27a` (`.dmg` SHA-256 prefix `b7a69dd5c46f47b5`), served by `python3 -m http.server 8000 --bind 127.0.0.1` (log: `GET /Diffwood_1.0.0_aarch64.dmg` 200 at 23:58); downloaded with Firefox, installed to `/Applications`, opened with the "Open Anyway" steps. `xattr -p` in the user's terminal failed with "Operation not permitted" (the terminal has no access to `~/Downloads`, a macOS privacy rule), so the evidence is on the installed app: `com.apple.quarantine` = `03c1;…;Firefox;…` (a downloaded copy; flag 0x40 is, as far as known, set after the user approves it [inferred]), `codesign -dv`: Identifier com.diffwood.diffwood, Signature=adhoc [agent-check]. The server was stopped after the check. User + agent.
- User checks 2, 3 and 4 passed, 2026-12-08 (user: "pass"), with the release build of `1530100` (Tasks 7 and 8 in it): preferences, window size and place after quit and start, the repository menu rows, the migrated recent list with `dev.gitview.app` still in place, and the fork icon in the Dock, Finder and ⌘Tab. During check 2 the user asked for Tasks 7 and 8 (Decisions above). User.
- Codex verified the batch 3 fixes at `a53f5c5` (chat-013 msg-014; batch 3 stays approved) and noted one non-blocking display bug: a repository directly under `/` showed its parent as `//` (`splitPath("/")` gives name and parent `/`). Fixed: `ParentPath` renders `/` once; one DOM test [agent-check]. Peer.
- Task 8 implementation (agent, 2026-12-08):
  - `src-tauri/src/window_state.rs`: the store is opened in `setup` with `StoreBuilder::disable_auto_save()` on the preflight's `store_path`, only when `store_allowed`. The plugin's default builder saves 100 ms after every `set`, which would write the file on every move [code-trace: `tauri-plugin-store-2.5.1/src/store.rs:82, 186`]. The page's `LazyStore` with the same absolute path gets the same store resource (the plugin keys stores by the resolved path) [code-trace]. The restore uses logical points: inner size and outer position; monitors are converted with each monitor's scale factor. `WINDOW_MIN` (900 × 560) is compared with `tauri.conf.json` by a Rust test. A failed restore only logs. Agent.
  - Rust tests (6): parse (missing, wrong-type, zero or negative size → no restore), rounding, a visible place, the minimum size, the 100 × 100 visibility rule at a monitor edge and with no monitor, a place on a second monitor that is or is not connected. `cargo test` 215 passed / 5 ignored; clippy, fmt exit 0; `npm test` 454 passed / 2 skipped; typecheck, ESLint, `prettier --check` of tracked files exit 0 [agent-check]. Agent.
  - Packaged check (measurement bundle, `tmp/m6-t8/run.sh`, base `tmp/m6-settings/window`, `GITVIEW_PREFS=log`, normal exit): run 1 with a seeded `{200, 150, 1000, 700}` → "window: restored 1000x700 at 200,150", the file kept it; run 2 with `GITVIEW_WINDOW=1280x800@100,80` (applied after the restore) → after the exit the file had `{100, 80, 1280, 800}`; run 3 → "restored 1280x800 at 100,80"; run 4 with `{9000, 5000, …}` → "center (saved place not visible)", and the file then had the centered place `{256, 86, 1000, 700}`. The real `com.diffwood.diffwood/settings.json` SHA-256, mtime and size unchanged [agent-check: `tmp/m6-t8/run*.log`]. The "other instances: 1" in these runs was the user's own release app (started 23:24 for User check 2), not a test instance [agent-check: `ps`]. Agent.
- Task 7 implementation (agent, 2026-12-08): the menu row's accessible name stays the full display path (`aria-label`) and its tooltip the root, so the rows stay distinct for VoiceOver and tests; the title-bar button shows only the folder name (`aria-label` and tooltip have the path). Checks: `npm test` 454 passed / 2 skipped (3 new), typecheck, build (392.16 kB, +3.7 % on M5b), ESLint exit 0, `prettier --check` of all tracked files exit 0. `npm run lint` exits 1 only because of two untracked files in `skills/shepard/` that appeared in the worktree at 23:07 and are not ours (left untouched) [agent-check]. Agent.
- User check 1 (keys) passed, 2026-12-08 (user: "all pass"). Measurement bundle rebuilt at `592b0d3` (new icon, current notices), started with `GITVIEW_SETTINGS_BASE=tmp/m6-settings/keys` (a test file with `history-50k` in the recent list, so the welcome screen showed and the real settings were not read) and `GITVIEW_KEYLOG=1`. Key log `tmp/m6-t6/keys.log`: ↑ ↓ moved the file in the commit tab ("→ true; file"); with the panel open, Tab ×5 and Esc reached the commit view handler as "ignored: panel open"; ⌘W, ⌘/ and ⌘Q came as menu keys. The user noted that ⌘R in History shows no visible change: expected, because a refresh keeps the list until the new first page (same commits) replaces it; the refresh itself was shown by the packaged `menu:refresh` run (history session 2 → 3, Task 3). The app wrote only the test file (it now also lists a repository the user opened with ⌘O); the real `com.diffwood.diffwood/settings.json` and `dev.gitview.app/settings.json` kept their mtime and size [agent-check]. User + agent.
- Codex approved batch 2 with its fixes and the icon commit at `7e3e03e` (chat-013 msg-009): no remaining Critical or Major finding; its documentation follow-up (notices doc wording, plan icon design and User check 1) is done in `b4f57f3`. Peer.
- Codex review of batch 2 (chat-013 msg-007, `7af1c25..9a8a049`): no Critical; all three findings confirmed by Codex's probes `tmp/m6-review-b2/snapshot/scripts/review-b2.test.mjs` (3 failing at `9a8a049`, 3 passing on the fixed files) [code-trace+agent-check]:
  - (Major) The notices missed the libraries embedded in Monaco: the file pattern skipped `ThirdPartyNotices.txt` (Marked, the Node.js `path` library, vscode-swift, …), and the DOMPurify copy (`@license DOMPurify 3.4.17 | (c) Cure53 …`) had no text. Fix: the pattern also takes `ThirdPartyNotices*` / `NOTICES*`; an `EMBEDDED` table maps Monaco's `vs/base/browser/dompurify/` to the installed `dompurify` package bound to version 3.4.17 (a Monaco dependency, with `LICENSE` and `LICENSE-MPL`); a new section lists the license and copyright header lines of the bundled source files that are not Microsoft's own (16 lines); an `@license <Name>` header of another project that no listed package, notice file or reviewed `SAME_PROJECT` entry (`scheduler` → React) covers stops the script. Result: 267 packages, 1 442 160 bytes. Peer.
  - (Minor) Fallbacks were chosen by name only. Fix: each entry is bound to the reviewed version and the exact `license` expression of the package and names its upstream; the donor file must contain a marker of its license (`Permission is hereby granted`, `Redistribution and use …`, `Mozilla Public License Version 2.0`); the crate `authors` are printed as "Authors (package metadata)", not as a copyright line. Codex agreed that checked exceptions are acceptable and that the MIT choice for the objc2 crates is supported upstream [docs-trace: Codex]. Peer.
  - (Minor) The release notes said that any unreadable settings file is copied. Fix: the text now separates content the app cannot use (copied, defaults) from a read or copy failure (notice, defaults, nothing saved, file unchanged), as `settings_file.rs` does. Peer.
  - Checks after the fix: `npm test` 451 passed / 2 skipped (3 new script tests: notices file kept, fallback version/license guard, uncovered `@license` header; the real-file test also checks Marked, Joyent, DOMPurify and no "Copyright (c)" line made from authors); `cargo test` 209 passed / 5 ignored; lint, typecheck exit 0; `npm run release` exit 0 (notices "up to date"), strict codesign exit 0, `.app` 7.68 MiB, `.dmg` 3.63 MiB, `hdiutil verify` 0, the mounted app verifies and its notices are byte-equal to the tracked file [agent-check: `tmp/m6-fix2/release.log`]. Agent.
- Icon (User check 4, part 1): the user answered "icon pick 1 but only circle piece"; the agent drew two readings (A1: the dark circle with the fork on the light tile; A2: the white fork on a dark tile) and the user chose **A2** (2026-12-08). User.
- Task 4 part 2 implementation (agent, 2026-12-08):
  - The icon has no Git logo, so the CC BY 3.0 attribution is not needed: removed from the About panel (no `credits`; Rust test `about_has_name_and_version`), from the notices file (no "App icon" section; regenerated), `docs/third-party-notices.md` (now says the icon is the project's own drawing) and the release notes. This replaces the plan's Attribution design (Design → Product name, identifier, icon) [inferred: the fork drawing is our own SVG paths]. Agent, after the user's pick.
  - Source `src-tauri/icons/source/app-icon.svg` (= `tmp/m6-icon/variant-a2.svg`) and `app-icon-1024.png` (`rsvg-convert`); `npm run tauri icon … --output tmp/m6-t4b/icons`, then only the file names that `src-tauri/icons/` already had were copied (the CLI also makes `64x64.png`, `android/`, `ios/`; not used) [agent-check]. `bundle.icon` unchanged. `iconutil -c iconset` of `icon.icns`: 16, 32, 64, 128, 256, 512, 1024 px; `32x32.png` 32, `128x128.png` 128, `128x128@2x.png` 256 (`sips`); the 16/32/128/512 px strip `tmp/m6-t4b/sizes.png` reads well [agent-check]. `git rm docs/backlog/app-icon-git-logo-with-fork.md`. Agent.
  - Release build again: notices check "up to date", strict codesign exit 0, the bundle's `icon.icns` byte-equal to the new one, `.app` 7.59 MiB, `.dmg` 3.60 MiB, `hdiutil verify` 0, mounted app verifies, notices byte-equal [agent-check: `tmp/m6-t4b/release.log`]. Tests: `npm test` 448 passed / 2 skipped (the attribution comparison test removed), `cargo test` 209 passed / 5 ignored, lint, typecheck, fmt exit 0. Agent.
- Task 6 implementation (agent, 2026-12-08):
  - `bundle.targets` `["app", "dmg"]`, `bundle.macOS.signingIdentity` `"-"`; `npm run release` = `CI=true tauri build --bundles app,dmg` (its `beforeBuildCommand` printed "third-party notices: up to date"); no Finder or TCC prompt; the bundler skipped notarization ("no APPLE_ID …"), as planned [agent-check: `tmp/m6-t6/release.log`]. Agent.
  - Release build checks (the normal bundle was built, never started): `codesign --verify --deep --strict` exit 0; `codesign -dv`: Identifier com.diffwood.diffwood, `flags=0x10002(adhoc,runtime)`, `Signature=adhoc`, `Info.plist entries=19`, `Sealed Resources version=2`; `CFBundleIdentifier` com.diffwood.diffwood, `CFBundleName` Diffwood, `CFBundleShortVersionString` and `CFBundleVersion` 1.0.0, `LSMinimumSystemVersion` 13.3; `lipo -archs` arm64; `hdiutil verify` exit 0; mounted read-only at `tmp/m6-dmg/mnt`: `Diffwood.app`, the `Applications` link and `.VolumeIcon.icns`; `codesign --verify --deep --strict` of the mounted app exit 0; its `Contents/Resources/THIRD-PARTY-NOTICES.txt` byte-equal to the tracked file (OFL text, `monaco-editor`, `react`, `tauri`, `serde` present); detach exit 0; `cargo tree -e features -i tauri`: 0 `devtools` lines without `dev-options`, 1 with it [agent-check: `tmp/m6-t6/checks.log`]. Agent.
  - Sizes: `.app` 7.58 MiB (gate ≤ 15 MiB; 6.24 MiB in the plan's probe, +1.31 MiB is the notices file), `.dmg` 3.64 MiB (gate ≤ 8 MiB). Gates met [agent-check]. Agent.
  - Quarantine simulation: a copy in `tmp/m6-dmg/q/` with `com.apple.quarantine` "0083;…;Safari;" → `spctl -a -t exec -vv`: "rejected" (exit 3), no `source=` line printed. Expected for an ad-hoc build; the real dialog is User check 5 [agent-check]. Agent.
  - The release build still has the old icon until the user picks a variant (Task 4 part 2); the build is made again then. Agent.
  - `docs/release-notes.md` (version 1.0.0, not released): requirements, the two Git messages quoted from `locate.rs`, install and "Open Anyway" steps, keys, settings location and the one-time copy, known limits from the backlog, notices and the icon attribution. Roadmap M6 status updated. Agent.
- Task 5 implementation (agent, 2026-12-08):
  - Rust `PRODUCT_NAME` is `crate::PRODUCT_NAME` in `lib.rs` (menu spec, About, the messages of `locate.rs` and `repo.rs`); a Rust test compares it with `productName` and the window title of `tauri.conf.json` and the config version with `CARGO_PKG_VERSION`. TS `PRODUCT_NAME` in `src/app/product.ts` (titles, `git.ts`, `details.ts`, `fileDiff.ts` fallbacks, the opening text); a vitest test compares it with the config, the window title and `index.html`, and checks that the identifier does not end with `.app` [agent-check]. `services/git.ts` imports `app/product.ts` (a constant only). Agent.
  - Version 1.0.0 in `tauri.conf.json`, `Cargo.toml` (and `Cargo.lock`) and `package.json`. The notices header now says Diffwood (regenerated; `cargo metadata --locked` needs the updated lock first) [agent-check]. Agent.
  - README: name, settings folder `com.diffwood.diffwood`, the one-time copy from `dev.gitview.app`, the codename executable, the new dev options, the notices command. Agent.
  - Checks: `! grep -rn GitView src src-tauri/src src-tauri/Info.plist index.html` exit 0 (README keeps "codename GitView" and the old folder name on purpose); Rust 209 passed / 5 ignored; `npm test` 449 passed / 2 skipped; lint (2 old warnings), typecheck, build (391.53 kB), fmt, clippy exit 0. Measurement bundle `Diffwood.app`: no ".app" warning in the build log; `PlistBuddy`: `CFBundleIdentifier` com.diffwood.diffwood, `CFBundleName` / `CFBundleDisplayName` Diffwood, version 1.0.0, `CFBundleExecutable` gitview, `LSMinimumSystemVersion` 13.3, the five usage texts begin with "Diffwood reads" [agent-check: `tmp/m6-t5/build-measure.log`]. Agent.
  - Old-identifier failure run (the Task 2 variant): injected base with `dev.gitview.app/settings.json` mode 000 → "migration failed … Permission denied", `allowed false`, the migration notice, `GITVIEW_PREFS=set` changed only the memory; after the normal exit the old file's mtime, size and mode were unchanged and no `com.diffwood.diffwood` folder existed; after the mode was restored, `GITVIEW_PREFLIGHT_ONLY=1` copied it byte-equal (retry works) [agent-check: `tmp/m6-t5/prefs-fail-old.log`]. Agent.
  - Real migration check (once, 2026-12-08 22:46): the destination folder did not exist; `GITVIEW_PREFLIGHT_ONLY=1` run 1 → "migration: copied …/dev.gitview.app/settings.json to …/com.diffwood.diffwood/settings.json", exit 0; the new file's SHA-256 equals the old one; the old file's SHA-256, mtime, size and mode unchanged; run 2 → "destination exists, kept", the new file's mtime unchanged [agent-check: `tmp/m6-t5/old-before.txt` = `old-after.txt`]. From now on a normal bundle reads `com.diffwood.diffwood/settings.json`, so the rule "never start a normal bundle" now protects that file. Agent.
- Codex approved batch 1 with its fixes at `7af1c25` (chat-013 msg-005): no remaining finding. Peer.
- Task 4 is split in two commits (agent, 2026-12-08): the notices and the About credits first; the icon (step 1, User check 4) after the user's pick, with `git rm docs/backlog/app-icon-git-logo-with-fork.md`. Reason: the user is away and the pick is theirs; Tasks 5 and 6 do not depend on the icon files (the release build is made again after the pick). The three variants are in `tmp/m6-icon/` (`variant-{a,b,c}.svg`, 1024/32/16 px PNGs, `sheet.png`, sent to the user). Agent.
- Task 4 part 1 implementation (agent, 2026-12-08):
  - Notices policy: a package without a license file stops the script unless the `FALLBACKS` table names it with a source text: 14 crates (`objc2` family, `block2`, `dispatch2`: MIT text of `serde` with the crate authors as copyright holders; `alloc-stdlib`: BSD-3-Clause file of `alloc-no-stdlib`, same author; `selectors`: MPL-2.0 file of `cssparser`, same Servo project) and the three npm Tauri plugin packages (they ship only `LICENSE.spdx`; MIT text of their Rust crates). An entry whose package left the build is an error [code-trace+agent-check: `cargo metadata` survey, 15 crates without files]. For crates under "Zlib OR Apache-2.0 OR MIT" the MIT option is used. Agent.
  - Vite's own helpers in the output (`vite/preload-helper.js`, `vite/modulepreload-polyfill.js`, `rolldown/runtime.js`) map to the `vite` and `rolldown` packages; `vite`'s `LICENSE.md` (111 kB, with its bundled dependencies) is included as it is [code-trace+agent-check: `dist/.modules.json`]. Agent.
  - Result: 266 packages (13 npm + `vite`, `rolldown`, 251 crates), 147 distinct texts, 1 343 766 bytes; texts are deduplicated by exact content only. `--check` with a removed `dist` after `npm run build` exit 0; with one extra package in the module list exit 1 ("differ at line 10: Packages (266) / (267)") [agent-check: `tmp/m6-t4/*.log`]. Agent.
  - `third_party_notices` uses the existing error code `git_failed` for a missing file (no new code, so `error.rs` and `APP_ERROR_CODES` stay unchanged); the panel shows its own text "The notices could not be read." [code-trace]. Agent.
  - Help → "Third-Party Notices" is an item without a key (`Item::Plain`), event `show-notices`, same modal frame. About: `AboutMetadata.credits` = the attribution (`menu::about_metadata`, Rust test); a vitest test compares the Rust and the script texts. Agent.
  - Checks: Rust 208 passed / 5 ignored; `npm test` 448 passed / 2 skipped (6 notices script tests, 1 NoticesView test); lint (2 old warnings), typecheck, build (main chunk 391.58 kB, +3.5 %), fmt, clippy exit 0. Measurement bundle (its `beforeBuildCommand` printed "third-party notices: up to date"): `Contents/Resources/THIRD-PARTY-NOTICES.txt` byte-equal to the tracked file; `menu:show-notices` → "modal notices", screenshot `tmp/m6-t4/notices.png`; no CSP line. The About panel is checked in User check 1 (muda has no call that opens it) [agent-check]. Agent.
- Codex review of batch 1 (chat-013 msg-003, `33968c9..4be1b6f`): no Critical; all three findings confirmed with Codex's probe `tmp/m6-review-b1/snapshot/src/review-b1.test.tsx` (3 failing) before the fix [code-trace+agent-check]:
  - (Major) A failed `set` was dropped: `writtenPrefs` claimed the value, a later save succeeded and cleared the notice, and the file kept the old preferences. Fix: the writer keeps every entry whose `set` failed as unsent (a newer value of the key replaces it) and sets it again before the next save; a save reports success only when all entries were set. Entries queued before the chain runs share one `set` per key. Tests: writer "sets the failed entry again …", "a newer value of an unsent key wins", store "a failed preference set … the file gets the newest value" (checks the saved content). Peer.
  - (Major) An open during the settings load mounted the workspace with default preferences, and its stores never got the loaded values. Fix: `App.tsx` shows the workspace only when `starting` is false (the open dialog stays available during the startup, M1). A second cause found while testing: `startup()` awaited the debounced save of changes made during the load, so `starting` stayed true for 500 ms; these startup writes are no longer awaited. Test: `App.startup.test.tsx` (App-level: open during the load → no workspace; after the load the first mounted stores have drawer 444, all lanes, the saved folders, inline). Codex's probe 2 still fails by design: it mounts the history hook before the load ends, which the App no longer does. Peer + agent.
  - (Minor) The repository menu's capture-phase Esc closed the menu behind a panel. Fix: its listener returns while a panel is open. Test: Modal test "the repository menu behind a panel". Peer.
  - Not changed: the 4096-byte passwd buffer (Codex: `dirs-sys` sizes it from `_SC_GETPW_R_SIZE_MAX`; no wrong path found; 4096 is above that fallback); the "about 64 measurements" wording of the budget is not a bound (Codex), noted here. Agent.
- Codex round 2 (chat-012 msg-006): approved, no Critical or Major finding; three Minor corrections applied: the notices check runs after the frontend build inside `beforeBuildCommand` and the resource maps to a leaf path; ⌘R / ⇧⌘R `preventDefault` before the modal return; the isolated real-plugin check with `GITVIEW_SETTINGS_BASE` scheduled in Task 2. Peer.
- `.dmg` built with `CI=true` (no Finder AppleScript, no TCC prompt) [code-trace: bundler strings; agent-check: probe built without a prompt]. Agent.

## Deferred

- ~~Window size and position saved between starts~~ — moved into M6 as Task 8 by the user (2026-12-08).
- Atomic writes of `settings.json` (temporary file and rename): the plugin writes in place; the file is small and the damaged-file guard keeps a copy of a broken file. Ask the user for a backlog item.
- Code signing with a Developer ID and notarization: roadmap Deferred; needs an Apple Developer account (cost) and a distribution decision (Open question 7).
- Universal (Intel) build: Open question 6.
- An arranged `.dmg` window (background, icon positions): needs the Finder Automation permission for the terminal; the plain window works.
- Other backlog items stay out of M6: `details-drawer-has-no-cache.md`, `drawer-has-no-file-filter.md`, `drawer-open-long-frame.md`, `drawer-shows-no-time-zone-signature-or-notes.md`, `webcontent-memory-grows-130mb-with-50k-commits.md`, `safari-heap-check-inconclusive.md`, `monaco-keeps-last-closed-commit-view.md`, `horizontal-scroll-restore-sometimes-zero.md`, `many-changes-file-not-folded-without-notice.md`, `tab-switch-reads-the-file-again.md`, `tabs-no-reorder-or-bulk-close.md`, `inline-mode-added-file-shows-empty-removed-line.md`, `locate-timing-test-flaky-under-load.md`. They are features or measurements, not polish of what exists; the release notes list the user-visible ones as known limits [inferred].

## Open questions

All eight decided by the user on 2026-12-08 (Decisions): Diffwood, `com.diffwood.diffwood`, then the recommended answers for 3–8.

1. Product name (roadmap Open question 1) — recommended: you choose the final name now, because the identifier, the About panel, the `.dmg` name and the settings folder follow it, and the icon design may depend on it, and changing it later needs one more migration [docs-trace: idea.md §1 "GitView is already taken"]. The agent does not check trademarks or stores (outward). If you want to wait: keep "GitView" for private builds and change only the identifier now.
2. Bundle identifier — recommended: `<your domain or GitHub account, reversed>.<name>` (for example `io.github.<account>.<name>`), not ending in `.app`, because the CLI warns about `.app` [code-trace+agent-check] and a reverse-DNS name you control avoids a clash with another app's folder [inferred].
3. Version of the first `.dmg` — recommended: `1.0.0`, because M6 completes the roadmap's MVP phases [docs-trace: roadmap phases]. Alternative: `0.6.0` (milestone number).
4. Shortcuts panel — recommended: yes, Help → "Keyboard Shortcuts" (⌘/) with a small panel, because the plain keys (↑ ↓, Page keys, ⌥↑ ⌥↓, Esc) are not visible anywhere in the app today [code-trace: only button titles show keys]. Alternative: only the menu and the release notes.
5. Icon design — recommended: the agent draws 2–3 variants of the Git logo with a fork symbol and you pick one, because the design is yours and the name may change it [docs-trace: backlog item]. Alternative: an icon without the Git logo (no attribution needed).
6. Architecture — recommended: Apple silicon only, because this Mac and a UTM VM are Apple silicon and a universal build needs a new Rust target and about twice the size [code-trace+agent-check: `rustup target list --installed`; inferred size]. Alternative: universal, if you have Intel Macs to support.
7. Signing and notarization — recommended: not in M6; ad-hoc signed build with the "Open Anyway" steps, because a Developer ID needs a paid Apple Developer account and a distribution decision (roadmap Deferred) [docs-trace].
8. Clean-Mac test method — recommended: a UTM macOS VM (with a clone before the Command Line Tools install), because this Mac has Xcode and removing it would break your development setup [code-trace+agent-check: `xcode-select -p`]. Alternatives: a second Mac; a new user account on this Mac only for the "with Command Line Tools" case.
