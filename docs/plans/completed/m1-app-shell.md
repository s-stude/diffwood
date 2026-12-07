# Plan: M1 — App shell and repository opening

Status: done (approved by user 2026-12-07; user checks passed 2026-12-07; revised after Codex review, chat-000 msg-002). Updated: 2026-12-07.

Part of [roadmap](../roadmap.md), phase 1 (Foundation). Mock: `docs/mocks/index.html`, presets "Welcome", "Welcome: not a Git repository", "Welcome: last repository missing", "Repository menu".

## Validation Commands

- `npm run lint` — ESLint + Prettier check
- `npm run typecheck` — `tsc -b` (app and `vite.config.ts` projects)
- `npm test` — `vitest run --passWithNoTests` (no tests exist in Task 1–2)
- `npm run build` — frontend production build
- `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test` — in `src-tauri/`
- `npm run tauri dev` — run the app and check by hand
- `npm run tauri build -- --bundles app` — packaged `.app` (Task 7)

Every task runs all the commands that apply at that point.

## Goal

The user can open a local Git repository with the native folder dialog, see it in the app shell (title bar with the repository selector, tab bar with an empty History tab), switch between recent repositories, and get the last repository back after a restart. From roadmap M1: "Done when: I can open a repository, restart the app, and it opens the same repository again." The packaged `.app`, started from Finder, finds Git or shows a clear error.

## Keep

- `docs/mocks/index.html` stays the visual reference. Its colors, sizes and texts go into the app.
- Read-only rule (ADR-002): no Git command that writes, and no Git setting or environment that makes a read write (see "Git runner").

## Remove / Add

- Change `package.json`: it becomes the Tauri project file. The mock server moves from `start` to `"mocks": "npx serve docs/mocks -l ${PORT:-3000}"`.
- Add `src/` (React + TypeScript, ADR-001), `src-tauri/` (Rust), `index.html`, `vite.config.ts`, `tsconfig*.json`, `eslint.config.js`, `.prettierrc`.
- Add Tauri plugins: `dialog`, `store`.
- Add npm packages: `react`, `react-dom`, `zustand`, `lucide-react`, `@fontsource/jetbrains-mono`, `tailwindcss` + `@tailwindcss/vite`, `vitest`, `eslint`, `prettier`.
- Add Rust crates: `serde`, `thiserror`; dev: `tempfile`. The login-shell `PATH` is read by our own small function (see Decisions).

## Design

### Frontend layout (from `idea.md` §8, in TypeScript)

```
src/
├── main.tsx
├── app/        App.tsx, AppShell.tsx, store.ts (Zustand)
├── components/ RepositorySelector.tsx, TabBar.tsx, TitleBar.tsx
├── views/      welcome/WelcomeView.tsx, history/HistoryView.tsx (placeholder)
├── services/   types.ts, git.ts (invoke wrappers), recent.ts (pure logic), settings.ts (store plugin)
└── styles/     app.css (Tailwind + tokens from the mock)
```

### Rust layout

```
src-tauri/src/
├── lib.rs          builder, plugins, state, invoke_handler
├── commands.rs     #[tauri::command] functions, thin
├── error.rs        AppError
└── git/
    ├── mod.rs
    ├── locate.rs   find and check the git executable
    ├── runner.rs   run_git(): spawn, isolated env, collect output
    └── repo.rs     open_repository logic
```

### Git executable

At startup, before the first command:

1. Read the login-shell `PATH` (`$SHELL -lc`, 3 s timeout, value between markers; skipped when `GITVIEW_GIT` is set) — a Finder launch has only the short GUI `PATH`. The process `PATH` follows it in the search.
   `GITVIEW_GIT=<path>` (if set) is the only candidate: for tests (Task 7) and users with a custom Git.
2. Candidates in order: `git` on that `PATH`, `/opt/homebrew/bin/git`, `/usr/local/bin/git`, `/usr/bin/git`.
3. Check each executable candidate in order with `git --version` (5 s deadline for the exit; after the exit, the output readers get the rest of the deadline but at least 200 ms; own process group killed at the end). The first usable one wins; when none is usable, the error of the first one is shown. `GITVIEW_GIT` has no fallback. Keep the path and the version in Tauri state.
4. Results: not found → `git_not_found`; times out, fails, or `/usr/bin/git` without Command Line Tools (`xcode-select -p` fails) → `git_unusable` with the reason. `/usr/bin/git` without Command Line Tools opens Apple's install dialog, so we check `xcode-select -p` first and show our own message with the install command.

Supported Git: 2.39 or newer (Apple Git of macOS 13). `GIT_NO_LAZY_FETCH` exists from 2.45. On older Git, a partial clone is refused with `partial_clone_unsupported` (see Decisions).

### Git runner

- `Command::new(<resolved git>)` with arguments as a list (no shell), `-C <dir>`.
- Environment isolation: remove every inherited `GIT_*` variable. Without this, an inherited `GIT_DIR` / `GIT_WORK_TREE` selects another repository: `GIT_DIR=<project>/.git git -C ~ rev-parse --show-toplevel` returns the project root [code-trace+agent-check]. The user's normal config files (`~/.gitconfig`, repository config) still apply.
- Then set: `GIT_OPTIONAL_LOCKS=0` (Git skips optional lock-taking work), `GIT_NO_LAZY_FETCH=1` (a read in a partial clone does not fetch and write objects), `GIT_TERMINAL_PROMPT=0`, `LC_ALL=C` (stable error text).
- Result: `GitOutput { status: i32, stdout: Vec<u8>, stderr: String }`. `run_git` does not decide what a non-zero status means; the caller does. A helper `run_git_ok` maps a non-zero status to `git_failed` with the stderr. Bytes are decoded at the command boundary (later blob reads stay bytes).
- Runs inside `tauri::async_runtime::spawn_blocking`; a `JoinError` maps to `git_failed`. No timeout or cancellation for M1 commands (see Deferred).
- Later milestones add `--no-ext-diff --no-textconv` to diff commands and read blobs with `cat-file`, without checkout filters (ADR-002).

### IPC

```ts
// src/services/types.ts
export type Head =
  | { kind: 'branch'; name: string; unborn: boolean }
  | { kind: 'detached'; oid: string };
export type RepositoryInfo = { root: string; name: string; head: Head };
export type AppErrorCode =
  | 'git_not_found' | 'git_unusable'
  | 'path_not_found' | 'not_a_directory' | 'permission_denied'
  | 'not_a_repository' | 'dubious_ownership' | 'bare_repository' | 'partial_clone_unsupported'
  | 'git_failed';
export type AppError = { code: AppErrorCode; message: string; detail?: string }; // detail = git stderr
```

`open_repository(path: string) -> RepositoryInfo`:

1. Path checks in Rust: missing → `path_not_found`; a file → `not_a_directory`; cannot read → `permission_denied`.
2. `git rev-parse --is-bare-repository --show-toplevel`. Exit 0 with `true` → `bare_repository`. Non-zero: a stderr line starts with `fatal: detected dubious ownership` → `dubious_ownership` (message points to Git's `safe.directory` setting, with no shell command); a line starts with `fatal: not a git repository` → `not_a_repository`; anything else → `git_failed` with stderr. Then `--show-toplevel`: a failure with `fatal: this operation must be run in a work tree` (inside `.git`) → `not_a_repository`; other failures → `git_failed`.
3. Git < 2.45 and the repository is a partial clone (`extensions.partialClone`, `remote.<name>.partialCloneFilter`, or `remote.<name>.promisor` = true as a Git boolean) → `partial_clone_unsupported`. A config read error → `git_failed`.
4. `root` = top level as Git prints it (Git resolves a `.git` file of a worktree or submodule). Subfolder → its root. `name` = last path part.
5. Head: `git symbolic-ref -q HEAD` — exit 0 → branch; exit 1 → detached, oid from `git rev-parse HEAD`; other → `git_failed`. For a branch: `git show-ref --verify -q <ref>` exit 1 (ref missing) → unborn; exit 0 → `rev-parse -q --verify HEAD^{commit}` must succeed, else `git_failed` (a ref to a missing commit is not unborn); other exits → `git_failed`.

`AppError` is `Serialize` as `{ code, message, detail }`, so the frontend can branch on `code`.

Root identity: the recent list and dedupe use `std::fs::canonicalize(root)` (symlink aliases become one entry). Linked worktrees have different roots, so they stay separate entries. Paths are not trimmed or changed; a path that is not valid UTF-8 → `git_failed` with a clear message, never a lossy conversion.

### Settings (Tauri Store, file `settings.json`)

| Key | Type | Rule |
| --- | --- | --- |
| `recentRepositories` | `string[]` | canonical roots, newest first, no duplicates, max 10 |
| `lastRepository` | `string \| null` | canonical root of the last opened repository |

- One module-level `new LazyStore('settings.json')`.
- Values are checked at run time; a wrong type is treated as empty (and logged).
- Write = set both keys, then `await store.save()`. A save failure shows a small non-blocking notice "Could not save recent repositories". It is not a Git error, and the app keeps working.
- A load or parse failure → empty settings and the same kind of notice; the Welcome screen works.
- "Clear recent repositories" removes all entries except the open repository. `lastRepository` does not change, so auto-reopen still works.
- `recent.ts` holds pure functions (`addRecent`, `removeRecent`, `clearRecent`) with unit tests. `settings.ts` reads, validates and writes.

### Open requests (concurrency)

- The store keeps a request counter. Each open (startup reopen, dialog, recent item) takes the next number. When a result comes back, it is used only if its number is still the latest. Only the latest request may set the repository, reset tabs, or save settings.
- A failed switch keeps the current repository and shows the error in a small banner under the title bar. On the Welcome screen the error shows under the button.

### Startup flow

1. Read settings. No `lastRepository` → Welcome.
2. `open_repository(last)`:
   - success → shell;
   - `path_not_found` → Welcome with "Cannot open … The folder was moved or deleted."; remove it from recent and set `lastRepository` to null;
   - any other error → Welcome with that error's message; keep the recent entry and `lastRepository` (the cause can be temporary: Git missing, permissions, ownership).
3. A user open that starts before step 2 ends wins (request counter).

### Window

`tauri.conf.json` → main window: `decorations: true`, `titleBarStyle: "Overlay"`, `hiddenTitle: true`, `trafficLightPosition: { x: 14, y: 19 }` (check in the native app that the lights are centered in the 38px bar), `minWidth: 900`, `minHeight: 560`.
`bundle.macOS.minimumSystemVersion`: see open question 4.
Drag: `data-tauri-drag-region` works only on the element that has it [docs-trace: tauri docs learn/window-customization.md]. Put it on the bar and on each passive child (path text, spacer); never on buttons. Capability `core:window:allow-start-dragging`. Capabilities are bound to the `main` window.

## Tasks

One task = one commit; each commit keeps the app working and the checks green.

### [x] Task 1: Scaffold Tauri v2 + React + TypeScript + Tailwind

#### Steps:

1. [x] Run `npm create tauri-app@latest` (template React + TypeScript, npm) in `./tmp/scaffold`, then move the files to the root. The root is not empty (`docs/`), so the tool cannot write there directly.
2. [x] Set identifier `dev.gitview.app` (codename), product name `GitView`.
3. [x] Add Tailwind (version per open question 4); `app.css` with the mock tokens (colors, 13px base, system font, JetBrains Mono from `@fontsource`, so it works offline).
4. [x] Add ESLint (typescript-eslint, react-hooks) + Prettier, Vitest; scripts `lint`, `typecheck` (`tsc -b`), `test` (`vitest run --passWithNoTests`), `build`, `mocks`.
5. [x] Replace the template page with an empty white window. Add `.gitignore` items (`node_modules`, `dist`, `src-tauri/target`, `tmp`).

#### Verification & Tests

- `npm run tauri dev` opens an empty window. All validation commands pass.

### [x] Task 2: Window chrome and Welcome screen

#### Steps:

1. [x] Overlay title bar config, drag regions, capability for dragging.
2. [x] `TitleBar.tsx` (38px, space for the traffic lights).
3. [x] `WelcomeView.tsx` as in the mock: icon, "Open a repository", text, "Choose folder…" button shown disabled (no action yet), "⌘ O" hint, slot for an error message.

#### Verification & Tests

- All validation commands pass.
- Visual checkpoint: the window drags by the title bar (also by the path text later), not by buttons; the traffic lights are centered in the bar; the screen matches the mock preset "Welcome".

- User checks (done by the user 2026-12-07):
  - [x] Drag the window by the title bar and by the path text; buttons do not drag.

### [x] Task 3: Git executable, runner and `open_repository`

#### Steps:

1. [x] `error.rs`: `AppError` with `thiserror`, `Serialize` as `{ code, message, detail }`.
2. [x] `git/locate.rs`: executable search and check (see "Git executable"); keep the result in Tauri state.
3. [x] `git/runner.rs`: `run_git` / `run_git_ok` with the isolated environment and `GitOutput`.
4. [x] `git/repo.rs`: `open_repository` with the rules above.
5. [x] `commands.rs`: async command with `spawn_blocking`; register in `lib.rs`.
6. [x] Tests. Fixtures are made with `tempfile` + `git init`, and commits use test-local `user.name` / `user.email` (`-c`), never the machine config:
   - repository root; subfolder → root; path with spaces and Unicode;
   - plain folder → `not_a_repository`; regular file → `not_a_directory`; missing path → `path_not_found`; folder without read permission → `permission_denied`;
   - bare repository → `bare_repository`;
   - unborn HEAD (no commits) → `branch`, `unborn: true`; detached HEAD → `detached` with oid;
   - linked worktree → its own root; submodule (`.git` file) → submodule root;
   - symlink to a repository → same canonical root as the target;
   - environment isolation: with `GIT_DIR` / `GIT_WORK_TREE` set in the test process to another repository, `open_repository(<plain folder>)` still returns `not_a_repository`;
   - `run_git` keeps exit status 1 apart from 128 (`symbolic-ref` case);
   - locate: a fake `PATH` with no git → `git_not_found`; a fake git script that sleeps → `git_unusable` (timeout).

#### Verification & Tests

- `cargo test`, `cargo clippy --all-targets -- -D warnings`, `cargo fmt --check`. The UI does not change in this task.

### [x] Task 4: Choose folder and app shell

#### Steps:

1. [x] Add the dialog plugin (`npm run tauri add dialog`); capability `dialog:allow-open`.
2. [x] `services/git.ts`: typed `openRepository()` wrapper around `invoke`; parse `AppError`.
3. [x] `app/store.ts` (Zustand): `repository`, `screen`, `error`, `requestId`; actions `openPath`, `closeRepository`; the request counter rule.
4. [x] Welcome: "Choose folder…" and ⌘O call `open({ directory: true, multiple: false })`; `null` (cancel) does nothing; each error code has its own text (mock texts for `not_a_repository` and `path_not_found`).
5. [x] `AppShell.tsx`: title bar with the repository selector (path with `~` for the home folder), refresh button (disabled until M2), tab bar with the permanent History tab, empty sidebar and main area; error banner for a failed switch.
6. [x] Unit tests with a mocked `invoke`: success, each error code, cancel, two opens that finish in reverse order (only the later request wins), a failed switch keeps the current repository.

#### Verification & Tests

- All validation commands pass.
- Run the app: choose a repository → shell with its path; choose a controlled non-repository fixture folder (`./tmp/not-a-repo`) → error; choose a subfolder → shell with the root path.

- User checks (done by the user 2026-12-07):
  - [x] Choose a repository in the native folder dialog → shell with its path.
  - [x] Choose `./tmp/not-a-repo` → error under the button.
  - [x] Choose a subfolder of a repository → shell with the root path.

### [x] Task 5: Settings and reopen the last repository

#### Steps:

1. [x] Add the store plugin (`npm run tauri add store`); capability `store:default`.
2. [x] `services/recent.ts` + tests: add moves to top, no duplicates, max 10, remove, clear keeps the open repository.
3. [x] `services/settings.ts`: one `LazyStore`, runtime type checks, `save()` after each write, error results instead of exceptions.
4. [x] Save on each successful open (only the latest request). Startup flow above, with the "last repository missing" Welcome state and the recent list on it.
5. [x] Tests with a mocked store: startup success; startup `path_not_found` (entry removed, `lastRepository` null); startup `git_unusable` (entry kept); stored value with a wrong type; load failure; save failure (notice, app still opens the repository); a user open during the startup reopen wins.

#### Verification & Tests

- All validation commands pass.
- Run the app: open two repositories, restart → the last one opens; rename its folder, restart → Welcome with the message and the other repository in the list.

### [x] Task 6: Repository menu

#### Steps:

1. [x] `RepositorySelector.tsx`: "Open another repository… ⌘O", recent list with a check on the current one, "Clear recent repositories"; Esc and an outside click close it.
2. [x] A switch resets the tabs (`idea.md` §2). A failed switch keeps the current repository and its tabs.
3. [x] Tests: menu actions call the store; clear keeps the current repository.

#### Verification & Tests

- All validation commands pass.
- Run the app: switch between three repositories with the menu; the mock preset "Repository menu" and the app look the same.

- User checks (done by the user 2026-12-07):
  - [x] Open the menu and compare it with the mock preset "Repository menu"; switch between repositories.

### [x] Task 7: Packaged app check

#### Steps:

1. [x] `npm run tauri build -- --bundles app` (unsigned, local only).
2. [x] Start the `.app` from Finder (not from a terminal): Git is found; open a repository; restart → it reopens.
3. [x] Start it with Git not usable: `open --env GITVIEW_GIT=/nonexistent/git GitView.app` (the override from Task 3; the user's Git stays untouched) → the Welcome screen shows the `git_not_found` text with the install hint.
5. [x] Found during the check: protected folders (`~/Documents`, Desktop, Downloads). Add `src-tauri/Info.plist` with the usage texts, and an "Opening …" screen with an access hint while macOS asks.
4. [x] Write the result and the Git version used into this plan's Decisions.

#### Verification & Tests

- The checks in steps 2–3 by hand. A clean Mac without Command Line Tools is checked in M6.

- User checks (done by the user 2026-12-07):
  - [x] Last repository in `~/Documents`, start the `.app` from Finder, choose **Allow** → the repository opens; start again → it opens with no question.
  - [x] Reset with `tccutil reset SystemPolicyDocumentsFolder dev.gitview.app`, start again, choose **Don't Allow** → `permission_denied` text, recent entry kept; start again → same text.
  - [x] Choose a folder in `~/Documents` with the native picker → it opens.
  - [x] On the waiting screen: **Cancel** → Welcome; **Choose another folder…** → that folder opens.
## Decisions

- Codex review (chat-000 msg-002), accepted by agent, all ten findings applied to this plan and the roadmap. Claims checked by hand: `GIT_DIR` override of `-C` [code-trace+agent-check]; mock `layout()` drops parents outside the list (`docs/mocks/index.html:288`) [code-trace+agent-check].
- Remove all inherited `GIT_*` variables instead of a list of known ones: a list can miss a variable, and the user's config files still apply. Agent.
- Git version policy: support 2.39+; refuse partial clones on Git < 2.45 (no `GIT_NO_LAZY_FETCH`). User confirmed 2026-12-07 ("ok on all").
- Open questions 1–5 answered by the user 2026-12-07 ("ok on all"): bare repositories rejected; npm; `dev.gitview.app` for private builds; Tailwind v4 with `minimumSystemVersion: "13.3"`; Git 2.39+.
- `trafficLightPosition: { x: 14, y: 17 }`: with y 18 the light centers were 1 px under the bar center in a window screenshot; y 17 centers them (checked with `screencapture -l` of the dev window). Agent.
- Window drag by the title bar is not checked by the agent (no tool to drag a native window); the user checks it by hand. Agent.
- Login-shell `PATH` is read by our own function (`git/locate.rs`), not `fix-path-env`: that crate is not on crates.io, only a Git dependency, and we need only `PATH`. Agent.
- `GITVIEW_GIT` environment variable selects the Git executable (only candidate). Needed for Task 7 (`open --env`), harmless because the user controls it. Agent.
- The located Git is cached only after a success; a failure is tried again on the next open, so installing Git while the app runs works. Agent.
- A folder inside `.git` gives `not_a_repository` with the text "inside a .git folder"; `rev-parse --show-toplevel` fails there. Agent.
- `rustfmt.toml` `max_width = 120`. Agent.
- Dubious ownership is tested only through the stderr classifier: a real fixture needs a folder owned by another user. Agent.
- Task 4 manual check: the agent cannot click in the native folder dialog. The store flow is covered by unit tests with a mocked dialog; the dev app starts and shows the active Welcome button (window screenshot). The user checks the dialog flow by hand (`./tmp/not-a-repo` exists for the error case). Agent.
- Capability `dialog:allow-open` only; `tauri add dialog` added `dialog:default` (message + save too), replaced for least privilege. Agent.
- Until Task 6, the repository selector button opens the folder dialog directly. Agent.
- The History tab shows the repository name and HEAD (branch, "no commits yet", or detached oid) as a placeholder until M2. Agent.
- Task 5 real-app check (agent): wrote `settings.json` in `~/Library/Application Support/dev.gitview.app`, started `tauri dev`: the last repository reopened; with a missing last path the Welcome screen showed "Cannot open … moved or deleted", the recent list kept the other entry, and the saved file had `lastRepository: null`. The test file was removed afterwards. [code+check]
- Settings are not saved before they are loaded at startup; a user open during the load is merged into the loaded list. Found while writing Task 5 (a save before the load would replace the stored list). Agent.
- `startup()` runs once per store (React StrictMode runs effects twice in dev). Agent.
- The Welcome screen shows the recent list whenever it is not empty (the mock shows it in the "missing" state only). Agent.
- Batch 1 review (Codex, chat-000 msg-006), fixed in a `fix:` commit: partial clones by all three promisor forms; one deadline for exit and output with process-group kill (a descendant that holds stdout cannot block); exact line-prefix error matching; "unborn" only when the branch ref is missing (`show-ref` exit 1), a ref to a missing commit is `git_failed`; ownership message without a shell command; `-lc` instead of `-ilc`; override checked before the shell probe; next candidate tried after a failure, non-executable files skipped. Agent, from review.
- Rust test fixtures are made in `<project>/tmp/rust-tests` (user rule: `./tmp`, not the system `/tmp`). That folder is inside this repository, so test builds of the runner (and the fixture helper) set `GIT_CEILING_DIRECTORIES` to it after the environment isolation; production isolation is unchanged. An earlier version of this plan said the rule did not apply to tests; that was wrong and is withdrawn (Codex, msg-009). Agent.
- Task 6: there is no tab state before M5, so "a switch resets the tabs" is done with `key={repository.root}` on the history view; M5 resets the tab store on a switch. Agent.
- Component tests use `@testing-library/react` + `happy-dom`, enabled per file (`// @vitest-environment happy-dom`); store and service tests stay in Node. Agent.
- Clicking the current repository in the menu only closes the menu (no reopen). Agent.
- Task 6 manual check: the agent cannot click in the native window; the menu behavior is covered by 6 component tests. The user compares the open menu with the mock preset "Repository menu". Agent.
- Batch 2 review (Codex, chat-000 msg-011), fixed in a `fix:` commit: settings writes run in a queue and each write saves the state at the time it runs (overlapping saves stored the older `lastRepository`); recent-list changes made while settings load are recorded and replayed on the loaded values (only the last open was kept, a clear was undone); the request is checked again after the cleanup save (a stale missing-folder error could show); an older failed save does not show a notice after a newer save. Each case has a test with a slow (gated) backend; 6 tests, all fail on the old store. Agent, from review.
- No doc-style comments (`/** */`, Rust `///` / `//!`): user rule "Do not write JDoc style comments"; replaced with plain comments where the reason is not obvious. Agent, from review.
- Task 7 results (agent, Git 2.50.1 Apple Git-155, macOS, unsigned release `.app` started with `open`, which uses LaunchServices like Finder) [code+check]:
  - a repository outside protected folders reopens at once (Git found with the GUI environment);
  - `GITVIEW_GIT=/nonexistent/git` → Welcome with the `git_not_found` text; the recent entry is kept;
  - a repository under `~/Documents` waits: macOS protects the folder (TCC) and the first file read waits for the access question (a `UserNotificationCenter` window appeared). From a terminal the terminal's permission applies, so dev runs do not show it. Found by elimination: dev build, release binary from the terminal, with `env -i`, and from `/` all work; only the `open` start with a Documents path waits.
  - Fix: `Info.plist` usage texts (Documents, Desktop, Downloads, removable and network volumes; checked in the built bundle with PlistBuddy). The texts only explain the question; they do not give access. The "Opening repository…" screen shows the path; after 1.5 s it says that macOS may ask for access, with "Cancel" and "Choose another folder…" (a late result of the stopped request is ignored); ⌘O works while an open waits (Codex, msg-013).
  - Not checked by the agent, because the agent must not answer the macOS access question: "Allow", "Don't Allow" (expected: `permission_denied` text, recent entry kept), relaunch after each, and a Documents folder chosen in the native picker. User checks.
- Batch 3 review (Codex, chat-000 msg-015): `startup()` kept `starting` true until the automatic reopen settled, so Cancel or a failed replacement during a waiting reopen showed only the title bar. Fixed: the reopen starts (and sets `opening`) before `starting` becomes false; 2 tests fail before and pass after. Task status corrected: tasks with open user checks stay unchecked. Agent, from review.
- User checks passed (user, 2026-12-07: "all good"): window drag, native folder dialog (repository, not a repository, subfolder), repository menu vs mock, Documents access (Allow / Don't Allow / relaunch / picker / Cancel / Choose another).
- Review option B (Codex reviews after each batch of up to 3 tasks). Default; user said "in autopilot".
- Startup error handling: only `path_not_found` removes a recent entry and clears `lastRepository`; other errors keep them. Agent, from review finding 1.
- A failed switch keeps the current repository. Agent, from review finding 6.
- "Clear recent repositories" keeps the open repository and auto-reopen. Agent, matches the mock.
- Old Task 5 split into Task 5 (settings + startup) and Task 6 (menu); new Task 7 (packaged `.app` from Finder). Agent, from review findings 6 and 7.

## Deferred

- Process timeout and cancellation for Git commands other than the version check: M1 commands are short. Needed in M2 for `git log` on large repositories.
- Clean Mac without Command Line Tools, signed build: M6.
- macOS stores folder access per code signature. Unsigned rebuilds can ask again; signing in M6 makes the answer stay.
- A user who chooses "Don't Allow" for Documents gets `permission_denied` from the Rust path check; the text could say where to change it (System Settings → Privacy & Security → Files and Folders). Small text change, later.
- Error messages from Rust show the full path (`/Users/…`); the mock shows `~/…`. Small text change, later.

## Open questions

None open. Answers are in Decisions.
