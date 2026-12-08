# Plan: M5b — Commit tabs and saved view state

Status: done — Tasks 1–6, Codex approved both batches (chat-010 msg-005, chat-011 msg-009) and the fixes from the user checks (msg-013, msg-017); packaged checks 2026-12-08; user checks passed 2026-12-08; the Safari heap result is inconclusive, accepted by the user as a limit. Updated: 2026-12-08.

Part of [roadmap](../roadmap.md), phase 3 (Inspect changes). Builds on [completed/m5a-diff.md](m5a-diff.md). Mock: `docs/mocks/index.html` (`S.tabs`, `openCommit()` ~336, `closeTab()` ~343, `tabbarHtml()` ~459, the parent `<select>` ~734, the keydown handler ~865; presets "Commit tab: side by side" (two commit tabs), "Merge commit: parent 2"). Git access: [ADR-002](../../adr/002-git-cli-backend.md). Monaco: [ADR-004](../../adr/004-monaco-and-style-csp.md). Branch: `m5b-tabs` (made from `m5a-diff`; M1–M5a are not merged into `master` yet).

## Validation Commands

- `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`
- in `src-tauri/`: `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test`
- `npm run tauri dev` — run the app and check by hand
- Release measurement bundle (from the project root): `CARGO_TARGET_DIR=tmp/target-measure npm run tauri build -- --bundles app --features dev-options` → `src-tauri/tmp/target-measure/release/bundle/macos/GitView.app`
- Normal bundle: `npm run tauri build -- --bundles app`
- Packaged runs with a painted window: `tmp/m5a-pkg/run-front.sh <repo> <mode> <done-pattern> <log> [png] [limit-s]` (start the binary, then `open` the bundle to bring it to the front; M5a Decisions, "Packaged-app checks")

Every task runs all the commands that apply at that point. A command passes only on **exit code 0** (`echo $?`), never on a count in its output.

## Goal

From roadmap M5b: "Tab manager (Zustand): History tab is permanent; one tab per commit (repository + full OID); activate an open tab instead of a duplicate; ⌘W, ⌘1…9." "Merge commits: parent selector (comparison base from M4)." "Limits: maximum open tabs and file size for the editor; a message instead of a freeze", with the M5a carry-overs: a line-count or time limit (300 000 lines took 3.6 s in the packaged app), the final per-side byte limit (8 MiB), and "a heap check of the memory growth over many file loads (+121–157 MB over 190 loads in the packaged app)". "History tab keeps branch, selection, drawer and scroll position when I come back. Each commit tab keeps its file, parent and scroll." "Done when: I can open three commits in tabs, switch between them, and every tab keeps its own selected file and scroll."

The user also asked to include the M5a Deferred items for M5b and three backlog items filed during the M5a user checks: "⌥↑ / ⌥↓ does not work or I do not understand how to use" (`docs/backlog/commit-tab-option-arrows-change-navigation-unclear.md`), Page Up / Page Down in the commit list (`commit-list-page-up-page-down.md`), and "when we open commit in a tab - commit message on sidebar does not show in full. wrap lines to show commit message" (`commit-tab-message-cut-in-sidebar.md`).

## Keep

- Read-only rule (ADR-002). **M5b adds no Git command.** It reuses `get_commit_details` and `get_file_diff` (M4, M5a) with the base the parent selector gives. All Git runs keep the isolated environment (`GIT_OPTIONAL_LOCKS=0`, `GIT_NO_LAZY_FETCH=1`).
- The four Rust request slots (History, details `drawer` and `tab`, `FileDiffs`), their cancel rules and the shared 1 s exit deadline (`slot.rs`, `commands.rs`).
- M5a commit view behavior for one file: the diff store rules (50 ms delay, generations, close on key change), the `createViewModel` ownership and disposal order in `DiffViewer`, notices, states, the side by side / inline switch, `tabsSession.diffMode`, the CSP (ADR-004).
- Both views stay mounted (`Workspace.tsx` `Views`): the inactive one is `invisible` + `inert`. The History view keeps branch, selection, drawer and scroll.
- M4 drawer and its details store (`drawer` slot), ↑ ↓ / Enter / Esc in the history.
- Our own code sets styles only through React (CSSOM), SVG attributes and the project stylesheet; no `data:` URLs.

## Remove / Add

- Frontend change:
  - `src/app/tabs.ts`: N commit tabs (Design → Tab model). `TabId` becomes `"history" | string` (commit tab id = full OID).
  - `src/app/details.ts`: a small result cache for the `tab` store (Design → Requests).
  - `src/components/TabBar.tsx`: N tabs, the limit notice, the active tab scrolled into view.
  - `src/views/commit/CommitView.tsx`, `DiffViewer.tsx`, `DiffHeader.tsx`, `ChangedFiles.tsx`, new `CommitBar.tsx` (merge parent select): reader target, full comparison key, view-state save / restore with pair owners, the current-change mark, the commit message, the `too_many_lines` state, the empty side.
  - `src/views/history/useHistoryKeys.ts`, `src/app/history.ts`: Page Up / Page Down / Home / End.
  - `src/views/history/CommitDrawer.tsx`: merge note text; "Open in tab" and a file double-click open with parent 1.
  - `src/app/shortcuts.ts`: ⌘1…9. `src/app/App.tsx`: the one `close-tab` event listener.
  - `src/styles/app.css`: two static rules for Monaco classes (current change, empty side).
  - `src/services/types.ts`: `FileDiff.state` adds `"too_many_lines"`; `DiffSide.lines`.
  - Dev modes: `GITVIEW_AUTOSCROLL=tabs:…`, `limit:…`; `GITVIEW_KEYLOG=1` (debug and `dev-options` builds only).
- Rust change:
  - `src-tauri/src/lib.rs` (or a new `menu.rs`): the whole app menu, built by us, with one ⌘W owner "Close Tab" (an event to the page) and "Close Window" on ⇧⌘W (Design → ⌘W).
  - `src-tauri/src/git/file_diff.rs`: a line limit per side (`MAX_SIDE_LINES`), state `too_many_lines`, `DiffSide.lines`. `MAX_SIDE_BYTES` stays 8 MiB (final).
  - `src-tauri/Cargo.toml`: `dev-options = ["tauri/devtools"]`, so the measurement bundle can be inspected with Safari's Web Inspector (heap snapshots). The normal bundle does not get it.
  - `src-tauri/src/commands.rs`: `GITVIEW_KEYLOG` passes to the page with the other dev options.
- Docs: roadmap M5b status; three backlog files removed (`git rm`) by the tasks that do them.
- Dependency: none.

## Design

### Research before the plan (agent, 2026-12-08)

Probe app `tmp/m5b-probe/monaco/` (Vite 8.4.1, `monaco-editor` 0.58.0 slim build as the app's, the app's options from `src/diff/options.ts`, served with the app's split style CSP; `run.cjs` drives Playwright 1.64.1 WebKit and Chromium; results in `results/`).

**View state across a model swap.** A tab switch disposes the old model pair (one shared editor, below). So the state must come back on a **new** pair with the same text. `IDiffEditor.saveViewState()` returns `{ original, modified, modelState }`; `modelState.collapsedRegions` holds the folded regions (`diffEditorWidget.js:328–345`, `diffEditorViewModel.js:263–277`) [code-trace+agent-check]. `restoreSerializedState` does nothing while the new diff has no regions yet (`diffEditorViewModel.js:270–273`) [code-trace]. Measured on a 3 000-line pair with 45 changes, scrolled to line 1 500 (WebKit and Chromium gave the same numbers) [code-trace+agent-check: `results/viewstate-c.txt`]:

| Restore order | First visible line (before: 1485) | Regions | scrollTop (before: 3448) |
| --- | --- | --- | --- |
| A: right after `setModel`, before the diff | 1485 | an opened region is lost (92, before 90) | 3316 |
| B: after `onDidUpdateDiff` | **1356** with an opened region (1485 without) | 90 | 3268 |
| C: after `onDidUpdateDiff`, then both editor states again | 1485 | 90 | 3448 |

Order B scrolls first and then opens the region above the viewport, which moves the content. Order C is exact in all cases, also for a 20 000-line pair at line 12 000. So the plan uses order C. The diff editor's `restoreViewState` also needs a real view (`codeEditorWidget.js:743–745`); the commit view stays mounted, so it has one [code-trace].

**One editor per tab costs memory.** Chromium, hidden diff editors (each with its own pair), JS heap after a forced GC [code-trace+agent-check: `results/editors.txt`]:

| Editors × lines per side | JS heap | DOM elements |
| --- | --- | --- |
| 0 | 6.1 MB | — |
| 1 × 2 000 | 11.5 MB | 1 638 |
| 5 × 2 000 | 20.3 MB | 8 660 |
| 10 × 2 000 | 28.5 MB | 17 034 |
| 10 × 20 000 | 134.2 MB | 90 471 |

So a mounted editor per tab costs about 2 MB per small file and about 12 MB per 20 000-line file in JS heap alone, plus WebContent memory that M5a already found hard to bound. One shared editor keeps that constant. Codex gave the same recommendation (chat-009 msg-002) [inferred].

**A time limit does not bound the diff.** WebKit, plain text, one change per 67 lines [code-trace+agent-check: `results/lines.txt`]:

| Lines per side | `maxComputationTime` | Time to `onDidUpdateDiff` | Longest frame | `quitEarly` |
| --- | --- | --- | --- | --- |
| 50 000 | 5000 | 375 ms | 90 ms | no |
| 100 000 | 5000 | 736 ms | 117 ms | no |
| 150 000 | 5000 | 1 215 ms | 110 ms | no |
| 200 000 | 5000 | 1 955 ms | 132 ms | no |
| 300 000 | 5000 | 3 827 ms | 174 ms | no |
| 300 000 | 2000 | 3 903 ms | 214 ms | no |
| 300 000 | 1000 | 3 839 ms | 232 ms | yes, but still 4 478 changes |
| 300 000 (one change per 20 lines) | 5000 | 5 427 ms | 220 ms | yes, 1 change |

`maxComputationTime` stops only the line-diff step; the rest (hashing, refinement, transfer) still takes the time. So a lower time limit gives a worse result for the same wait. A line limit works: time grows faster than the line count, and 200 000 lines take about 2 s (the packaged app was about 10 % faster than headless WebKit at 300 000 lines in M5a). The limit is checked in Rust, so a refused file sends no text.

**Empty side of an added file.** For an added file (original `""`), Monaco reports a change `original 1–1 → modified 1–N` and draws one `.line-delete` and one `.char-delete` on the original side; a final newline in the new text does not change it; inline mode draws two `.line-delete` elements [code-trace+agent-check: `results/viewstate.txt`, `added`]. The original editor root has the classes `editor original` (`.editor.original`) [code-trace+agent-check]. So a static rule scoped by a class on our host can hide the red background (Design → Commit view).

**⌘W.** With no menu of our own, Tauri 2.13 installs a default macOS menu. Its File menu has `PredefinedMenuItem::close_window` (⌘W) (`tauri-2.13.0/src/menu/menu.rs:142–215`, `enable_macos_default_menu: true` in `app.rs:1773`) [code-trace]. A menu key equivalent can close the window before the page reacts [inferred, not run: needs a real key press]. So ⌘W goes through a menu item of our own (below); a page `keydown` handler alone is not enough.

**Web Inspector in the packaged app.** wry 0.58.2 calls `setInspectable(true)` (macOS 13.3+) only under `#[cfg(any(debug_assertions, feature = "devtools"))]` and when the window's `devtools` attribute is on (`wry-0.58.2/src/wkwebview/mod.rs:608–621`); Tauri 2.13 has the `devtools` feature (`tauri-2.13.0/Cargo.toml:87`) [code-trace]. So the measurement bundle (`dev-options`) gets `tauri/devtools`, and Safari → Develop → this Mac → GitView opens its Web Inspector [docs-trace: Apple `isInspectable`]. The normal bundle stays without it (the in-webview devtools use a private API) [code-trace: wry comment].

**Commit details size.** A 100 000-file commit is about 8.6–10.3 MB of JSON (M4 Task 6) [docs-trace: `completed/m4-details.md` Decisions]. That decides the cache rule (Design → Requests).

**Agent limits.** The agent cannot press keys, click, or use Safari's Web Inspector UI. So the ⌘W / ⌘1…9 / ⌥↑ ⌥↓ key routing in WKWebView and the Web Inspector heap snapshots are User checks. The agent checks the logic with dev modes and synthetic events, and reads the key log the user produces (Design → ⌥↑ ⌥↓).

### Tab model (`src/app/tabs.ts`)

```ts
export type TabId = "history" | string;   // a commit tab id is the full OID
export type CommitTab = {
  commit: Commit;                // list row (oid, parents, subject, author, time)
  parent: number;                // index into commit.parents; 0 for a root or normal commit
  fileKey: string | null;
  filter: string;
  collapsed: ReadonlySet<string>;
  view: SavedView | null;        // Design → Saved view
};
export type SavedView = { key: string; state: unknown; change: number | null }; // key = diffKey(oid, base, fileKey)
export type TabsState = {
  active: TabId;
  order: string[];               // commit tab ids, left to right
  tabs: ReadonlyMap<string, CommitTab>;
  notice: string | null;         // "20 tabs are open. Close a tab to open another."
  diffMode: DiffMode;
  open(commit: Commit, opts?: { fileKey?: string; parent?: number }): void;
  close(id?: string): void;      // default: the active tab; History never closes
  activate(id: TabId): void;
  activateIndex(n: number): void; // ⌘1…9
  selectFile, setFilter, toggleFolder, setParent, saveView, setDiffMode, dismissNotice
};
```

- **Identity.** The tab store is per repository open (made in `historyMount.ts`), so the repository is part of the identity, and the id is the full OID. `open` of an OID that has a tab activates it (no duplicate). When `opts.fileKey` is given it selects that file; when `opts.parent` is given and differs, it sets the parent (as `setParent`).
- **Order.** A new tab goes to the right end (mock `openCommit`). The tab bar scrolls the active tab into view.
- **Close** (✕, ⌘W, middle click is not in scope). Closing the active tab activates its left neighbor; History is the left neighbor of the leftmost commit tab (mock `closeTab`: `S.tabs[max(0, i − 1)]` with History at index 0). Closing an inactive tab keeps the active one. ⌘W on History does nothing.
- **⌘1…9.** ⌘1 is History, ⌘2…⌘9 are the first eight commit tabs (the mock: `S.tabs[n - 1]`, History first). A number without a tab does nothing. The handler is in `shortcuts.ts` (`onAppKey`), `preventDefault` only when it acts.
- **Limit** (Open question 1): at most 20 commit tabs. `open` of a new OID at the limit does not open a tab; it sets `notice`, shown in the tab bar's right end with ✕ ("20 tabs are open. Close a tab to open another."). Activating an existing tab always works.
- **Repository switch** (Open question 3): all commit tabs close, as in M5a (the stores are made again by the AppShell key). `refresh()` keeps them (commits do not change).
- **Per-tab state** is in the tab entry: `parent`, `fileKey`, `filter`, `collapsed`, `view`. It lives for the app session; M6 saves panel widths and the diff mode to disk, not tabs [docs-trace: roadmap M6].

### Requests: one reader target (Codex msg-002, msg-004)

There is one `tab` details store and one diff store, and they keep their Rust slots. Exactly one commit tab is the **reader target** at any time, so tabs never cancel each other in Rust [code-trace: `slot.rs` claim cancels the older request]:

- the active commit tab; or, while History is active, the **retained** tab: the commit tab that was active last, while it is still open; else none.
- `CommitView` owns `target: { tabId, oid, base } | null`, derived from the tab store. Only the target's keys go to `details.show` and `fileDiff.show`. No other tab starts a read.

**Transitions** (all tested in Task 2):

| From → to | Reads | Editor pair |
| --- | --- | --- |
| A (loading) → History | A stays the target: its pending details and file reads finish, and a details result may start A's file read (it is A's own, at most one read each) | kept; a view state is saved (below) |
| History → A | none when A's pair is shown; else A's reads go on | restore only if the shown pair is not A's |
| History → B (A retained) | B becomes the target; A's pending reads are closed by the key change (M4 rule) | A's view is saved into A and its pair released at once; the editor stays mounted and empty until B's diff arrives |
| ✕ on the retained A while History is active, B open | target becomes none: one `close_details(tab)`, one `close_file_diff` (only when a key is set); **no read for B** until B activates | `setModel(null)`, A's pair released |
| close the last commit tab | target none, as above | released |
| A → B → A while reads are pending | each change is a new generation in the one store, and a key change closes the active read, so B's read is cancelled and A's own (cached or new) wins | as below |

- **Details cache.** `createDetailsStore(root, deps, { cache })` for the tab store adds a result cache keyed by `(oid, base)`. `show(oid, base)` closes an active read for another key first (M4 rule), then, on a cache hit, sets `details` at once with no read. `retain(keys)` drops all entries not in `keys`; `CommitView` calls it with the `(oid, base)` of every open tab after each tab or parent change. The cache has a **byte budget**: each entry's size is estimated as `2 × (message length + Σ path and old-path lengths) + 200 × files` bytes [inferred: UTF-16 strings plus object overhead]; the target's entry is always kept; the other entries are kept while their sum is ≤ 32 MiB, and the least recently targeted ones are dropped first (read again on activation: ≤ 0.6 s for 100 000 files, M4). The remaining risk (the estimate is not a measurement of the JS heap) is recorded; Task 6 measures 20 tabs. The drawer store has no cache (M4 behavior unchanged).
- **Files.** The diff store reads the selected file of the target only. On a switch to another tab it reads that file again (about 65–75 ms, M5a); there is no diff cache (M5a Deferred).
- **Full comparison key** (Codex msg-002, Major). Details, the selected file and the diff input are accepted only when `details.oid === tab.commit.oid && details.base === base`, where `base = comparisonBase(commit.parents, tab.parent)`. Today `CommitView.tsx:275` checks only the OID [code-trace]. `useFirstFile`, `useCommitKeys` and `ChangedFiles` use the same check.

### Shared editor and saved view (`CommitView`, `DiffViewer`)

- **One `CommitView`, one `DiffViewer`, one Monaco editor** for all commit tabs. `DiffViewer` is mounted while **at least one commit tab is open**, whatever the selected file, loading, errors, empty comparisons or History activation; it unmounts when the last commit tab closes and when the workspace is disposed (Codex msg-006: `CommitView` itself is mounted for the whole repository workspace, `Workspace.tsx:46–51`, and `DiffViewer` loads Monaco on mount, `DiffViewer.tsx:64–82`; so a History-only open loads no Monaco and leaves no editor). It is not mounted only while a file is selected (today `DiffArea`, with the header and the viewer, mounts only when `file` is set: `CommitView.tsx:284–293` [code-trace]). With no file, no text diff or an error, the viewer has no pair (`setModel(null)`) and the cover shows the state, as M5a. So the editor survives loading gaps, empty comparisons and tab switches.
- **The pair has an owner.** Each pair carries `{ tabId, key, generation }` (`key = diffKey(oid, base, fileKey)`). A pair changes on another target, another file or another parent (M5a rules: new pair, `createViewModel`, dispose the old view model, then the old models).
- **Save.** Before a pair is replaced or released, and when History becomes active, the viewer saves `saveViewState()` and the current change index **into the pair's owner tab** (`saveView(owner.tabId, { key, state, change })`), not into the tab that is active when the callback runs. It does not save while the pair's restore is still pending (the last valid snapshot stays). A tab that is closed gets nothing.
- **Restore** (order C, research above). When a new pair's key equals its owner tab's `view.key`: after the first `onDidUpdateDiff` of that pair (generation check, M5a rule), call `restoreViewState(state)`, then request one animation frame; in the frame, check owner, key and generation **again**, then call `getOriginalEditor().restoreViewState(state.original)` and `getModifiedEditor().restoreViewState(state.modified)`, and mark the restore done. A pair replacement or the unmount cancels the pending frame (`cancelAnimationFrame`).
- A file or parent change drops that tab's `view` (a new file starts at the top, as M5a).
- **Mode.** The diff mode is global for the session (M5a). Side by side ⇄ inline keeps the pair, so Monaco keeps the scroll. A view saved in one mode and restored in the other restores both editor states; the inline view shows the modified editor's state [inferred; Task 2 checks it in a browser].
- **Not restored:** a view saved for a file whose diff now comes back `binary`, `too_large`, `too_many_lines`, `unavailable` or an error (no pair).
- **What a saved view holds** (research): both editors' cursor and scroll state (vertical and horizontal) and the folded regions. Task 2's browser check covers both scroll axes on both sides, the original side for a deleted file, and an opened region.

### Merge parent selector

- **Where:** a commit bar at the top of the commit view's main area, mounted for every merge commit tab whatever the file, details or diff state (Codex msg-004: a merge can have no changes against parent 1 and changes against parent 2, and the control must stay to switch back). It holds "Compare with [Parent 1 · abc1234 ▾]" (a native `<select>`, as the mock ~734) on the right. The diff header (`DiffHeader`, 46 px) stays below it, only when a file is selected. No bar for a normal or a root commit, so their layout does not change [inferred: mock places the select in the diff header; the bar keeps it visible with no file].
- `setParent(i)`: sets `parent`, drops `view`, keeps `fileKey` when that file is in the new comparison (checked when the new details arrive), else selects the first file (`firstFileKey`); an empty comparison selects nothing ("No changed files" in the sidebar, as M5a). The details and file-diff keys already include the base (`diffKey`, `DetailsKey`) [code-trace: `fileDiff.ts:39`, `details.ts:17`].
- The select stays enabled while details load or after a details error, so the user can always change the parent. A parent that is not in the repository (shallow boundary) gives the M4 boundary text in the sidebar; the select stays.
- **Sidebar note:** "Compared with parent 2 `def5678`" (or "first parent").
- **Drawer** (M4): the note becomes "Compared with first parent `abc1234`. Select another parent in the commit tab." (mock ~634). The drawer's files come from the first-parent comparison, so "Open in tab" and a drawer file double-click call `open(commit, { fileKey, parent: 0 })`: an open tab of that commit switches to parent 1 and selects the file (Decision).
- `CommitTab.parent` is 0 for a root or normal commit; `comparisonBase(parents, 0)` gives `null` for a root (M4).

### Editor limits

- **Bytes:** `MAX_SIDE_BYTES` stays **8 MiB** (final). M5a measured an 8 388 635-byte pair at 424–430 ms longest frame in the packaged app, 9 MiB missed [docs-trace: M5a Decisions].
- **Lines** (Open question 2): `MAX_SIDE_LINES = 200 000` per side, checked in Rust after the decode, with the **same line rule as the editor input** (`toLF` in `diffText.ts:6` turns CRLF and a lone CR into LF; Codex msg-004: `"x\r" × 300 001` is 600 002 bytes and 1 line by a `\n` count, but 300 002 lines in Monaco, the empty last line included [code-trace+agent-check: Codex Node probe, msg-004 and msg-006]). Count: every CRLF, lone CR and LF is one line break; lines = breaks + 1 (a Monaco model of `""` has 1 line, and a text ending in a break has an empty last line, as the editor shows it). Applies to each decoded side (UTF-8, UTF-16, Windows-1252) and to a symlink or submodule text. Above it: state `too_many_lines`, `DiffSide.lines` set, no text sent. Text: "This file has too many lines to compare (300 000 lines; limit 200 000)." 200 000 lines took 1 955 ms in headless WebKit (gate 3 s) [code-trace+agent-check: probe]. The `too_large` check stays first (no `--batch` read above 8 MiB).
- **`maxComputationTime`** stays 5000 ms; the `quitEarly` notice stays (it still covers dense changes: 300 000 lines with one change per 20 lines gave `quitEarly`) [code-trace+agent-check].
- **Tabs:** 20 (Tab model).

### Commit view changes

- **Sidebar message** (backlog `commit-tab-message-cut-in-sidebar.md`): the subject wraps (`break-words`, no `truncate`); below it the body (`messageBody(details.message)`, `whitespace-pre-wrap break-words`) when the tab's details are there, in a block with `max-h-[30vh] overflow-y-auto`, as the drawer's message (`CommitDrawer.tsx:132`). The file tree keeps the rest (`min-h-0 flex-1`). Before the details arrive, only the subject shows.
- **Empty side** (M5a Deferred, cosmetic): the editor host gets `gv-no-old` when `diff.old` is null, and `gv-no-new` when `diff.new` is null. Static rules in the project stylesheet set a transparent background for `.line-delete` / `.char-delete` inside `.editor.original` (`gv-no-old`) and `.line-insert` / `.char-insert` inside `.editor.modified` (`gv-no-new`), side-by-side mode only. Inline mode keeps Monaco's marks (one empty removed line), because its deleted lines are view zones in the modified editor [inferred]. The selectors depend on Monaco 0.58.0 class names; the version is pinned (ADR-004). Checked in headless WebKit (computed background of those elements).

### ⌥↑ / ⌥↓ (backlog `commit-tab-option-arrows-change-navigation-unclear.md`)

What the code does today: the counter starts at `1 / N` without a scroll; ⌥↓ goes to change 2; at both ends the step clamps; ⌥ arrows from the filter field are ignored; a short file shows all changes, so `revealLineInCenter` moves nothing (`CommitView.tsx:131–145, 227–241`) [code-trace]. Each one can look like "does nothing". The WKWebView key routing is not proven (unit tests run in happy-dom) [inferred].

**Find the cause.** `GITVIEW_KEYLOG=1` (debug and `dev-options` builds) logs each `keydown` at window capture to stderr through `dev_log`: `key`, `code`, modifiers, `target` (tag, class, inside `.monaco-editor`), `defaultPrevented` before and after our handler, and the handler's decision (`file`, `change`, `ignored: <reason>`). The user presses ⌥↓, ⌥↑, ↓ in the measurement bundle (User check 1); the agent reads the log and records the cause. If ⌥ arrows never reach the page, the fix is a menu item with that accelerator (as ⌘W) [inferred].

**Visible effect** (Open question 4), whatever the cause:

- The counter starts at "– / N" (no current change). ⌥↓ goes to change 1, ⌥↑ to change N. Then it steps and clamps as now.
- The current change gets a mark: a decoration (`createDecorationsCollection`) with a class on its lines (left border and a light tint, a static rule in the project stylesheet), on the modified side, or the original side for a pure deletion. The lines are revealed with `revealRangeInCenterIfOutsideViewport`, so a short file does not jump.
- At an end, the counter's button for that direction is disabled.
- The buttons' titles stay "Previous change (⌥↑)" / "Next change (⌥↓)".

### Page Up / Page Down / Home / End in the commit list (backlog `commit-list-page-up-page-down.md`)

Open question 5. Recommended: they **move the selection** (as ↑ / ↓ do, so the drawer follows and ↑ / ↓ continue from there): Page Down / Page Up by one page = `max(1, floor(table height / ROW) − 1)` rows; Home to row 0; End to the last loaded row (the table loads the next page when it scrolls near the end, M2). The row is scrolled into view by the existing `scrollFor`. `onHistoryKey` handles them with the same guards as ↑ / ↓ (no modifier, not in an editable field, History active), with `preventDefault`. The page size comes from the table (`CommitTable` reports its height to the store, as it reports the first visible row).

### ⌘W through the menu (`lib.rs`; Codex msg-004)

Tauri 2.13's default menu has `close_window` **twice**: in Window (`menu.rs:153–164`) and in File (`menu.rs:202–213`), and muda 0.22.2 gives that predefined item ⌘W (`items/predefined.rs:709–711`); `PredefinedMenuItem` has no `set_accelerator` [code-trace: Codex, installed sources]. So the app builds its whole menu itself:

- App menu, Edit and View items as Tauri's default (About, Services, Hide, Quit; Undo … Select All; Fullscreen), so ⌘C / ⌘A / ⌘Q keep working.
- File: "Close Tab" — a normal `MenuItem`, id `close-tab`, accelerator `CmdOrCtrl+W`; "Close Window" — a normal `MenuItem`, id `close-window`, accelerator `CmdOrCtrl+Shift+W`.
- Window: Minimize, Zoom — **no** predefined Close Window item.
- So the complete menu tree has exactly one ⌘W owner. A Rust test walks the tree and counts the items whose accelerator is ⌘W (1) and ⇧⌘W (1), and checks that no `PredefinedMenuItem::close_window` is in it (if Tauri's mock runtime cannot build menus, a debug-build dev mode logs the same walk at start, and Task 1 records it).
- `on_menu_event`: `close-tab` → `emit_to("main", "close-tab", ())`; `close-window` → `window.close()` (the app exits as before: one window).
- **Page listener.** One listener for the app's life, in `App.tsx`: `listen("close-tab", …)` in an effect; the cleanup calls the unlisten function, also when `listen()` resolves after the cleanup (a `disposed` flag; then unlisten at once). The handler calls `close()` on the current tab store (`currentHistory` → its tabs store), so a repository switch needs no new listener. On History, it does nothing; the window stays (⇧⌘W or ⌘Q closes it).
- The page has no `keydown` handler for ⌘W [inferred: one owner].
- The agent checks the event path with a dev mode that emits the event from Rust (`GITVIEW_AUTOSCROLL=tabs:…:close`); the real keys (⌘W, ⇧⌘W, ⌘W on History) are User check 1.

### Memory and the heap check (M5a carry-over; Codex msg-004)

M5a: WebContent RSS grew +121–157 MB from 10 to 200 file loads in the packaged app; Monaco held 0 models after the close; headless WebKit grew +15–36 MB [docs-trace: M5a Decisions]. RSS cannot tell retained JS objects from other WebKit memory. The check looks for **growing retention in the heaps it can measure**; it does not name a cause for RSS it cannot measure.

**Procedure** (one process; dev mode `diffs:0:200:slow:pause`): the mode loads files 1…10, then shows file 0 again and pauses 120 s ("paused at 10"); loads files 11…200, shows file 0 again and pauses 120 s ("paused at 200"); then closes the tab, waits 5 s and pauses 120 s ("paused after close"). So the live content and editor state are the same at the first two samples (one tab, file 0, same mode). At each pause the same GC procedure runs before the sample.

1. **Agent, headless Chromium** (built `dist`, mocked IPC with the fixture's real data, `tmp/m5a-t4/webkit/check.cjs` with CDP added): at each pause `HeapProfiler.collectGarbage`, `Runtime.getHeapUsage` and a heap snapshot of the page; the Monaco editor worker is attached through `Target.setAutoAttach` and sampled the same way (`Runtime.getHeapUsage` on its session). Snapshots are summarized by constructor (count and retained size: `TextModel`, `DiffEditorViewModel`, `ViewModel`, `DecorationsCollection`, `ModelData`, our closures, detached DOM) into `tmp/m5b-heap/` and kept.
2. **User, packaged** (measurement bundle, now inspectable): at each "paused" log line, Safari → Develop → GitView → Timelines → JavaScript Allocations → a snapshot (the Web Inspector runs a GC before it). The user exports the three snapshots (`.json`) into `tmp/m5b-heap/safari/`; the agent compares them by object type. If the worker is not shown in Safari's inspector, that coverage gap is recorded.
3. **Gates:** page heap growth from "paused at 10" to "paused at 200" ≤ 10 MB in both engines; no Monaco model, view-model or editor type whose count grows with the loads; "after close": 0 `TextModel`, 0 diff editors; worker heap growth ≤ 10 MB where measured.
4. **Result wording.** Gates pass → "no growing retention found in the measured heaps (page, and worker in Chromium)". The RSS growth that stays is recorded as a limitation with the numbers, and the user decides whether to accept it (Open question 7). A gate fails → the snapshot comparison names the retained objects, and the fix is in Task 6 (or a recorded decision with the user).

The tab work adds one gate: 20 open tabs (small commits, shared editor) cost ≤ 50 MB WebContent RSS above one tab [inferred from the probe: the shared editor stays one].

### Dev modes (debug and `dev-options` builds only)

- `GITVIEW_AUTOSCROLL=tabs:R1,R2,R3[:F][:L][:close]`: open rows R1–R3 in tabs (file F, default 0), scroll each tab's diff so line L (default 200) is the first visible line of the modified side, then switch A → B → C → A → History → A. Log per switch: tab, time from `activate` to the restored `onDidUpdateDiff` + restore, the first visible line and `scrollTop` before leaving and after coming back, and the selected file. `:close` then sends the `close-tab` menu event from Rust three times and logs the tab count after each one.
- `GITVIEW_AUTOSCROLL=tabs-max:R`: open R tabs from rows 0…R−1, log the tab count, the notice text and WebContent-relevant counts (`getModels`, `getDiffEditors`).
- `GITVIEW_AUTOSCROLL=limit:N:F`: open row N, file F; log the state (`too_many_lines`, `too_large`) and the time.
- `GITVIEW_KEYLOG=1`: the key log (above).
- `diffs:N[:K][:slow][:pause]` (M5a, plus `:pause` for the heap procedure above).
- `parent:N[:P]` (Task 3) and `tab:N:F:step` (Task 5).

### Measurements (Task 6)

Fixtures: `tmp/fixtures/diff-large` (M5a) plus a commit with a 199 999-line file and a 200 001-line file (added to `diff_fixture`, a new fixture version so M5a numbers stay comparable), and `tmp/m5a-probe/repo`. Packaged runs use the measurement bundle with the window in front (`run-front.sh`).

- **Tab switch** (`tabs:0,1,2`, small files): activation → restored view ≤ 300 ms; first visible line after the switch equals the one before, in 3 of 3 runs; no frame gap > 500 ms.
- **Parent switch** on a merge commit: selection → the new diff shown ≤ 500 ms (details read + file read) [inferred: M4 details ~100 ms + M5a file ~75 ms + Monaco].
- **Lines:** the 199 999-line file ≤ 3 s, no frame gap > 500 ms; the 200 001-line file shows "too many lines" ≤ 300 ms.
- **Tabs:** `tabs-max:21` → 20 tabs and the notice; WebContent RSS at 20 tabs minus at 1 tab ≤ 50 MB.
- **Heap:** the two gates above.
- **Regression:** M5a's `diffs:0:100` gates (≤ 5 calls during the moves, exactly 1 after, frame p95 ≤ idle + 2 ms, no Git process 1 s later, 0 models / editors / workers after the close).
- **Bundle:** the main entry chunk within +5 % of M5a (361.9 KB).

A gate is checked only after the numbers are in Decisions; a miss gets a fix or a recorded decision before the step is checked.

## Tasks

One task = one commit; each commit keeps the app working and the checks green. Review batches (option B): Tasks 1–3, then Tasks 4–6.

### [x] Task 1: Tab store with N tabs, tab bar, ⌘1…9, ⌘W menu

#### Steps:

1. [x] `tabs.ts` (Design → Tab model): `order`, `tabs`, `active`, `open` with dedup and options, `close(id?)` with the neighbor rule, `activate`, `activateIndex`, the 20-tab limit and `notice`. `CommitView` and the open actions use the active tab (one `CommitView`; `DiffArea` keyed as before for now). `historyMount.ts` unchanged except the store's new shape.
2. [x] `TabBar.tsx`: one tab per entry (icon, short hash, subject, ✕ with title "Close tab (⌘W)"), active mark, the active tab scrolled into view, the limit notice with ✕. `shortcuts.ts`: ⌘1…9. `lib.rs`: the whole menu (Design → ⌘W), `close-tab` event, `close-window` handler; the one page listener in `App.tsx`. Dev mode `tabs:…:close` (event path only) and `tabs-max:R`.
3. [x] Tests:
   - `open` of a new OID adds a tab at the right end and activates it; of an open OID only activates it (and selects the file / sets the parent when given); no duplicate;
   - `close` of the active tab activates the left neighbor; of the leftmost commit tab, History (mock); `close` of an inactive tab keeps the active one; `close()` on History does nothing;
   - ⌘1 → History, ⌘2 → first commit tab, ⌘9 with three tabs → nothing; ⌘ with Shift or ⌥ → nothing;
   - the 21st `open` keeps 20 tabs and sets the notice; activating an existing tab at the limit works; closing a tab and opening again works;
   - the `close-tab` event closes the active commit tab once; on History it does nothing; a listener whose `listen()` resolves after the effect cleanup is removed at once (two mounts → still one close per event);
   - Enter, double-click on a row, drawer file double-click and "Open in tab" open or activate the right tab;
   - Rust: the complete menu tree has exactly one item with ⌘W (`close-tab`) and one with ⇧⌘W (`close-window`), and no predefined Close Window item (menu built in a test helper with Tauri's mock runtime; if that cannot build menus, the debug-build start log of the same walk, recorded in Decisions).

#### Verification & Tests

- All validation commands pass. Dev app on `tmp/m5a-probe/repo`: `tabs:0,1,2:0:200:close` logs 3 tabs, then 2, 1, 0 after the events; `tabs-max:21` on `tmp/fixtures/history-50k` logs 20 tabs and the notice; screenshot of the tab bar.

### [x] Task 2: Per-tab state: details cache, full comparison key, saved view

#### Steps:

1. [x] `details.ts`: the `cache` option with the byte budget, `retain(keys)`. `CommitView`: the reader target (active or retained tab) and the transitions table; the full comparison key gate (Design → Requests); `retain` after each tab or parent change; both stores cleared when the target becomes none.
2. [x] `DiffViewer` / `CommitView`: one shared editor mounted while at least one commit tab is open (no OID key, not inside the file-only part), pair owner, save into the owner before every pair change and on History activation, restore in order C with the re-check after the frame, change index saved and restored. Dev mode `tabs:R1,R2,R3[:F][:L]` with the switch sequence and logs.
3. [x] Tests:
   - every row of the transitions table, with slow fakes: A → B → A (B's read closed, A's own details, cached with no read; late B result dropped); A loading → History → A (no second read); History → B (A's reads closed, B read); ✕ on the retained A while History is active and B open (one close each, no B read, pair released); closing the last tab;
   - a tab that is neither active nor retained never calls `getCommitDetails` or `getFileDiff`;
   - a cache hit after a pending read for another key still closes that read first;
   - `retain` drops closed tabs' entries; with the budget lowered in the test, a small-file-count result with a 1 MB message is dropped first when it is the least recently targeted, and read again on activation;
   - details with the right OID and another base are not used (no file list, no diff input);
   - Monaco mocked: switching tabs calls `saveViewState` before the pair changes and stores it in the outgoing pair's owner; on return, `restoreViewState` runs only after the matching `onDidUpdateDiff`, and both editor states again in the next frame; a late diff event of an older pair does not restore;
   - A → B during A's queued restore frame: the frame is cancelled (or its re-check fails), nothing is restored into B's pair, and A's saved view is not overwritten by an unfinished state;
   - A → B → A before A's first restore completes: A's last valid snapshot is restored once;
   - the viewer stays mounted (same editor instance) through: no file → file → empty comparison → file, History activation, and closing a retained tab while other tabs stay (then mounted with no pair);
   - a History-only repository open calls no `loadMonaco()` and creates no editor;
   - closing the last commit tab disposes the editor, the view model and the models (`getModels() = 0`); closing it while `loadMonaco()` is pending creates no editor after the load ends;
   - a file change in a tab drops its saved view (new file at the top);
   - History → the same commit tab: no new read, no new pair;
   - the History view keeps selection, drawer and scroll after visits to three tabs (store not disposed; `scrollTop` kept in the dev mode).

#### Verification & Tests

- All validation commands pass. Measurement bundle with the window in front, `tabs:0,1,2:0:200` on `tmp/fixtures/diff-large` and on `tmp/m5a-probe/repo`: the logged first visible line after each return equals the one before; screenshots of the three tabs.
- Browser check (probe `tmp/m5b-probe/monaco/`, extended; WebKit and Chromium): after a pair swap and order-C restore, equal vertical **and** horizontal scroll on both sides (long lines), an opened region, the original side of a deleted file, and a view saved in side-by-side mode restored in inline mode (and back): the first visible line is the same.

### [x] Task 3: Merge parent selector

#### Steps:

1. [x] `setParent` in the tab store; the parent select in the persistent `CommitBar` (only for merges; Design → Merge parent selector); the sidebar note; file kept when present in the new comparison, else the first file; the saved view dropped.
2. [x] Drawer: the new note text; "Open in tab" and the file double-click open with `parent: 0`.
3. [x] Tests:
   - the selector lists "Parent 1 · abc1234", "Parent 2 · def5678"; choosing parent 2 reads details with base `parents[1]` and the file diff with the same base;
   - a file present in both comparisons stays selected; a file only in parent 1's comparison → the first file of the new tree;
   - details of parent 1 arriving late after a switch to parent 2 are dropped;
   - a drawer file double-click on a commit whose tab shows parent 2 → the tab shows parent 1 and that file;
   - no commit bar for a normal or a root commit;
   - a merge with no changes against parent 1 and changes against parent 2: the select is shown with "No changed files", switching to parent 2 shows its files, switching back shows "No changed files" and the select again (empty → non-empty → empty);
   - the select stays usable while details load, after a details error, and for a parent that is a shallow boundary;
   - each tab keeps its own parent through tab switches.

#### Verification & Tests

- All validation commands pass. Dev app on a merge in `tmp/fixtures/history-50k` (or a probe merge in `tmp/m5b-probe/merge`, built with writing Git commands under `tmp/`): screenshots of parent 1 and parent 2; compare with the mock preset "Merge commit: parent 2".

— Review batch 1 (Codex): Tasks 1–3. —

### [x] Task 4: Editor limits and the empty side

#### Steps:

1. [x] Rust `file_diff.rs`: `MAX_SIDE_LINES`, state `too_many_lines`, `DiffSide.lines`; `types.ts` and the error/state texts; `MAX_SIDE_BYTES` comment "final (M5b)". The `too_many_lines` state text in `CommitView`.
2. [x] The empty side classes and stylesheet rules (Design → Commit view). `diff_fixture` v2 with the 199 999 / 200 001-line files. Dev mode `limit:N:F`.
3. [x] Tests:
   - Rust: 200 000 lines → `text`; 200 001 → `too_many_lines` with both line counts, no text; the boundary at 200 000 / 200 001 for LF, CRLF, lone CR (`"x\r".repeat(199999)` → 200 000 lines, `.repeat(200000)` → 200 001) and mixed endings, on the old side and on the new side, and for UTF-16LE text; `""` is 1 line; a text ending in a break counts the empty last line (the same counts as Monaco models of `toLF(text)`, checked once in the frontend test against `toLF(...).split("\n").length`); a side above 8 MiB is still `too_large` and never read with `--batch` (counting fake Git); the line check runs after the binary check (a binary file stays `binary`);
   - frontend: the `too_many_lines` text; no editor content then;
   - `gv-no-old` / `gv-no-new` are set for A / D files and not for M.

#### Verification & Tests

- All validation commands pass. Headless WebKit on the built `dist`: an added file in side-by-side mode has no visible red background on the original side (computed style of `.line-delete`), and a modified file still has it. Packaged screenshot of an added and a deleted file. `limit:` on the fixture: both line files.

### [x] Task 5: Change navigation, key log, Page Up / Down, sidebar message

#### Steps:

1. [x] Change navigation (Design → ⌥↑ / ⌥↓): "– / N" start, the current-change decoration and its stylesheet rule, reveal only when outside the viewport, disabled buttons at the ends. `GITVIEW_KEYLOG=1` in `commands.rs` and the page.
2. [x] Page Up / Page Down / Home / End in the commit list (Design). Sidebar message (Design → Commit view). `git rm` the three backlog files: `commit-tab-option-arrows-change-navigation-unclear.md`, `commit-list-page-up-page-down.md`, `commit-tab-message-cut-in-sidebar.md` (the first one only if User check 1 confirms the fix; else it stays with the key-log result added).
3. [x] Tests:
   - the counter shows "– / N" after a file opens; ⌥↓ → 1 / N, ⌥↑ from the start → N / N; the step clamps; the decoration moves to the current change; the buttons are disabled at the ends;
   - a synthetic ⌥↓ from inside `.monaco-editor` and from the tree steps the change; from the filter field it does not;
   - the key log records the target and the decision (log function mocked);
   - Page Down with 20 visible rows moves the selection by 19; Page Up at row 5 → row 0; Home → 0; End → the last loaded row; nothing while the commit tab is active or in a text field;
   - the sidebar shows the subject wrapped and the body when the details are there; a long body scrolls in its block and the tree keeps its space.

#### Verification & Tests

- All validation commands pass. Packaged screenshots: a commit with a long message in the sidebar; a file with the current-change mark after a dev-mode step (`tab:N:F` plus a step in the dev mode).

### [x] Task 6: Measurements, heap check, user checks, roadmap

#### Steps:

1. [x] Measure all gates (Design → Measurements) in the packaged measurement bundle; the Chromium heap comparison; numbers into Decisions; a miss gets a fix or a recorded decision.
2. [x] Ask the user for the Safari heap snapshots and the key log (User checks); record the results; close or keep the ⌥ arrows backlog item by the result.
3. [x] Roadmap: M5b status and plan link; Deferred items moved to M6 or the backlog (with the user's agreement).

#### Verification & Tests

- All validation commands pass, measurements recorded.
- User checks:
  - [x] 1. Measurement bundle started with `GITVIEW_KEYLOG=1` (the agent starts it): in a commit tab press ⌥↓, ⌥↑, ↓ in the file tree and inside the diff; then ⌘W on a commit tab, ⌘W on History, ⌘1, ⌘2, and last ⇧⌘W (the window closes). Tell the agent when done; the agent reads the key log.
  - [x] 2. Open three commits in tabs (double-click, Enter, a drawer file). In each, select another file and scroll the diff. Switch with clicks and ⌘1…⌘4: every tab shows its own file and scroll. Close tabs with ✕ and ⌘W. Go to History: branch, selection, drawer and scroll are as before.
  - [x] 3. Open a merge commit, switch to parent 2 and back; open another tab and come back: the parent stays.
  - [x] 4. In the History list, use Page Down / Page Up / Home / End. In a commit tab, read a long commit message in the sidebar.
  - [x] 5. Safari → Develop → GitView (measurement bundle, `diffs:0:200:slow:pause` started by the agent): at each of the three "paused" points the agent names, take a JavaScript Allocations snapshot and export it into `tmp/m5b-heap/safari/`.

— Review batch 2 (Codex): Tasks 4–6. —

## Decisions

- Plan approved by the user with the recommended answers to Open questions 1–7 (20 tabs, refuse with a notice; 200 000 lines per side; tabs close on a repository switch; "– / N" start and a current-change mark; Page Up / Down move the selection, Home / End; view state per app session in memory; remaining RSS recorded as a limitation for the user to accept). Implementation in autopilot mode with Codex review, option B; the user checks stay for the user. User, 2026-12-08.
- Branch `m5b-tabs` from `m5a-diff`; merging M1–M5a into `master` waits for the user. Agent, 2026-12-08.
- One shared Monaco editor with a saved view state per tab, not one editor per tab: a hidden editor costs ~2 MB JS heap per 2 000-line pair and ~12 MB per 20 000-line pair, plus ~1 600–9 000 DOM elements [code-trace+agent-check: probe]; Codex recommended the same (chat-009 msg-002). Agent.
- Restore order C (after the diff, then both editor states again): orders A and B lose an opened region or the first line [code-trace+agent-check: probe]. Agent.
- One reader target (the active tab, or the retained tab while History is active); the `tab` details slot and the `FileDiffs` slot stay single; details results are cached per `(oid, base)` for open tabs under a 32 MiB estimated budget [inferred from `slot.rs` claim rules; Codex msg-002, msg-004]. Agent.
- Codex plan review (chat-009 msg-004), all accepted by agent after checking them [code-trace+agent-check: `diffText.ts:6`, `menu.rs:153–213`, `CommitView.tsx:284–293`]:
  - (Major) the line count must follow `toLF` (lone CR, CRLF), or a 600 KB CR-only file passes as 1 line → same line rule as the editor input, boundary tests;
  - (Major) the default menu has Close Window on ⌘W in File **and** Window → the whole menu is ours, one ⌘W owner, normal items for both, tested tree walk; one page listener with late-`listen` cleanup;
  - (Major) the selector inside the file-only diff header disappears for an empty comparison → a commit bar for merges, always mounted; the viewer mounted for the commit view's life;
  - (Major) History retention and pending restores had no owner → reader target with a transitions table; pairs carry an owner; restore re-checks after the frame; no save of an unfinished restore;
  - (Major) heap sizes alone cannot explain RSS → one process with pauses and equal state, retained-object comparison, worker heap where measurable, result wording limited to the measured heaps;
  - (Major, msg-006) mounting the viewer for the commit view's life would load Monaco on a History-only open and keep an editor after the last tab closes → mounted while at least one commit tab is open, with tests for no load, last-tab disposal and a pending load;
  - (Minor) close rule as the mock; cache byte budget instead of a file count; restore coverage for both axes, the original side and a mode change; page step at least one row.
- A line limit, not a time limit: `maxComputationTime` 1000–2000 ms did not shorten a 300 000-line diff [code-trace+agent-check: probe]. Agent.
- ⌘W through a menu item of our own, because the default macOS menu maps ⌘W to "Close Window" [code-trace: Tauri `menu.rs`]. Agent.
- "Open in tab" and the drawer file double-click open with parent 1, because the drawer's files come from the first-parent comparison [inferred]. Agent.
- M5b adds no Git command [code-trace: Design]. Agent.
- Task 1, menu test: Tauri's mock runtime cannot build a menu (`muda::Menu` can only be created on the main thread; cargo tests run on other threads) [code-trace+agent-check: test run]. So, as the plan allows, the menu comes from a spec (`menu.rs` `spec()`) whose `Predefined` type has no Close Window; a Rust test walks the spec (one ⌘W owner `close-tab`, one ⇧⌘W owner `close-window`, no accelerator with two owners), and the debug / `dev-options` start log walks the real tree. Packaged measurement bundle log: `[File] item:close-tab item:close-window … [Window] predefined:Minimize predefined:Zoom; owners of CmdOrCtrl+W 1, of CmdOrCtrl+Shift+W 1`, no predefined "Close Window" [code-trace+agent-check: `tmp/m5b-t1/close.log`]. The predefined accelerators in the spec are copied from muda 0.22.2 `PredefinedMenuItemType::accelerator`. Agent.
- Task 1: the tab store already keeps `retained` (the commit tab that was active last, while open) and `targetTab()`, so the commit view keeps the M5a behavior (History → tab: no new read) before Task 2 [code-trace+agent-check: tests]. ⌘1…9 read `KeyboardEvent.code` (`Digit1`…) first and `key` second, so a layout whose digit row gives other characters still works [inferred]. The limit notice clears when a tab closes or a new tab opens. Agent.
- Task 1, tab strip: with many tabs the strip scrolls without a visible scroll bar (`gv-no-scrollbar` in `app.css`: WebKit drew an overlay bar over the tabs), and the active tab is scrolled into view again when the notice appears (it made the strip narrower and hid the active tab) [code-trace+agent-check: `tmp/m5b-t1/max.png` before and after]. Agent.
- Batch 1 (Tasks 1–3 and the fix `b3a2faf`) approved by Codex, no finding left (chat-010 msg-005). Peer.
- Task 5 [code-trace+agent-check: tests, `tmp/m5b-t5/step.png`]: the counter is "– / N" until the first step; the current change is a whole-line decoration `gv-current-change` (left bar and tint, `app.css`) on the modified side, or the original side for a pure deletion; `revealRangeInCenterIfOutsideViewport`; the previous / next button is disabled at the first / last change (both stay enabled at "– / N"). A saved change index comes back with the view. The key log is written by the commit view's own window-capture handler (it sees every keydown first and its ⌥ path calls `stopPropagation`, so a later listener would miss those keys); each line has key, code, modifiers, target, `defaultPrevented` before → after and the decision (`file`, `change`, `ignored: <reason>`); "key log on" is logged at start. Page size = rows below the sticky header − 1, at least 1 (600 px → 19), reported by the table with a ResizeObserver; Page / Home / End with ⇧ do nothing. The two backlog files for Page keys and the sidebar message are removed; the ⌥ arrows one waits for User check 1. Dev mode `tab:N:F:step` (two steps before the log) added for the screenshot; probe commit with a long message in `tmp/m5b-t4/repo`. Agent.
- Task 4, fixture v2: the 199 999- and 200 001-line files are in a **separate** repository `tmp/fixtures/diff-lines` (built by `diff_fixture`, `.ready` marker), not new commits on `diff-large`, so the M5a rows and numbers of `diff-large` stay the same (a new commit on `main` would shift every row). Short lines (`{i}\n`, one change per 67 lines), so both files stay far under 8 MiB and hit the line limit, not the byte limit. `diff-large`'s `lines300k.txt` is now `too_many_lines` (as planned). Agent.
- Task 4, line rule: `line_count` in Rust counts CRLF, a lone CR and LF as one break each, lines = breaks + 1; the frontend test checks the same strings against `toLF(t).split("\n").length` [code-trace+agent-check: both tests]. The check runs after the binary check and only on decoded text (also submodule and symlink text); above the limit both sides get `lines`, text and encoding are cleared. Numbers in the state text use `toLocaleString("en-US")` ("300,000 lines; limit 200,000"), as the other counts in the app. Agent.
- Task 4 checks [code-trace+agent-check]: headless WebKit on the built `dist` (`tmp/m5b-t4/check.cjs`, a copy of the M5a harness with computed styles): an added file in side by side has `gv-no-old` and `rgba(0, 0, 0, 0)` for `.editor.original .line-delete` / `.char-delete`; a modified file keeps `rgba(255, 0, 0, 0.2)` and the green insert fills. Packaged screenshots of an added and a deleted file (`tmp/m5b-t4/ad-0.png`, `ad-1.png`, probe `tmp/m5b-t4/repo`): no fill on the empty side. Packaged `limit:0:0` / `limit:0:1` on `tmp/fixtures/diff-lines`: the 199 999-line file is text after 1 850 ms with a **1 307 ms** longest frame; the 200 001-line file shows "too many lines" after **349 ms** (both sides 200 001 lines). Against the Task 6 gates (≤ 3 s and no frame gap > 500 ms; ≤ 300 ms) the frame gap and the refusal time miss; Task 6 looks at them. Agent.
- Codex review of batch 1 (chat-010 msg-003), all accepted after a failing test for each [code-trace+agent-check]: (Major) a close-tab listener disposed while its `listen()` was pending still closed a tab on an event before the promise settled → the handler checks `disposed`; (Minor) a cache miss did not trim, so a former target above the budget stayed after a slow or failed read → trim on a miss too; (Minor) History was not scrolled into view on activation → same scroll rule as the commit tabs. Codex also noted that Task 6 must use three text diffs with a non-zero scroll for the tab-switch gate (`diff-large` row 2 is not a text diff; `history-50k` files stay at line 1). Fix commit after Task 3. Peer.
- Task 3, file after a parent change: the commit view, not the store, checks the file when the new details arrive: the file stays when the new comparison has it, else the first file of the new tree, else none. The same rule covers a tab opened with a file that is not in its comparison (it was blank in M5a) [code-trace+agent-check: tests]. The drawer's opens (file double-click, "Open in tab") use a separate callback with `parent: 0`; Enter and a row double-click keep the tab's parent [code-trace]. Agent.
- Task 3, dev mode `parent:N[:P]` (added; not in the plan's list): opens row N and logs when parent 1's diff shows; with P, switches to parent P + 1 and logs the time to the new diff (Task 6 "Parent switch" uses it). Agent.
- Task 3 checks, measurement bundle on the merge `b318c73` (row 0 of `tmp/fixtures/history-50k`): parent 1 shows `f.txt`; parent 2 shows `f.txt` and `side.txt` (D), the sidebar note "Compared with parent 2 07c4736" and the select "Parent 2 · 07c4736"; switch to the shown diff 295 ms; screenshots `tmp/m5b-t3/parent1.png`, `parent2.png` [code-trace+agent-check]. Against the mock preset "Merge commit: parent 2": the same label and option text; the select is in a commit bar above the diff header (Design), not inside the header. Agent.
- Task 2, cache budget: the budget is checked when a result arrives **and** when a cached entry becomes the target (the old target then counts as "other"); without the second check a big entry stayed over the budget after the target moved [code-trace+agent-check: `details.test.ts`, the budget test failed first]. Agent.
- Task 2, saved view and file changes: the viewer saves a pair's view into its owner only while the owner's current key (OID, base of its parent, file) equals the pair's key. A file or parent change drops the view, and the save that happens when the old pair is released is skipped, so X → Y → X shows X at the top (as M5a) [code-trace+agent-check: test "a file change drops the tab's saved view"]. Agent.
- Task 2, first file of a retained tab: `selectFile(key, id)` takes the tab id, so the first-file selection of the retained tab works while History is active (its details arrive late) [code-trace+agent-check: test]. Agent.
- Task 2 checks, measurement bundle, `tabs:0,1,2:0:200` [code-trace+agent-check: `tmp/m5b-t2/diff-large.log`, `history-50k.log`, screenshots `.png`]: every return shows the same first visible line and scrollTop as before leaving (diff-large: line 48 / 0, line 166 / 2961; history-50k: line 1 / 0); restore after the tab switch 157–321 ms; History → the tab: no new pair (0 ms). The probe repository has only 2 commits, so `tmp/fixtures/history-50k` replaced it for three tabs. Row 2 of diff-large (`big11.txt`) has no text diff, so it logs `line -1`. The ≤ 300 ms gate is Task 6's. Agent.
- Task 2 browser check (probe `restoreC`, `tmp/m5b-probe/monaco/results/restore-c.txt`) [code-trace+agent-check]: order C after a pair swap is exact for both sides, vertical and horizontal (WebKit: left 200 / 200), with an opened region (90 regions), at 3 000 and 20 000 lines, and on the original side of a deleted file (scrollTop 26 842, left 300); saved in side by side and restored in inline: same first line (1485; scrollTop differs because inline adds the removed lines), and back to side by side exact. Saved in inline and restored in side by side: same first line; Chromium (not WebKit) loses the horizontal offset there, and a later plain inline toggle moves the view to line 1624 in both engines — that is Monaco's own mode toggle with no restore in it (M5a behavior, not changed). Agent.
- Task 1 checks, measurement bundle: `tabs:0,1,2:0:200:close` on `tmp/fixtures/history-50k` (the probe repository has only 2 commits) logged 3 tabs, then 2, 1, 0 after the three Rust `close-tab` events, then 0 models and 0 diff editors; `tabs-max:21` logged 20 tabs and the notice; screenshot `tmp/m5b-t1/max.png` [code-trace+agent-check]. Agent.

- Codex approved the plan after round 3 (chat-009 msg-008), with no Critical or Major finding left. Peer.
- Task 6, long frame of the 199 999-line file (Task 4 miss: 1 307 ms packaged). Cause: with `hideUnchangedRegions` on, Monaco 0.58.0 makes one `CollapsedCodeOverlayWidget` per hidden region, and each `addWidget` calls `_updateMaxMinWidth`, which scans all widgets, so the cost grows with the square of the region count (the fixture has 2 985 changes) [code-trace+agent-check: Chromium CPU profile of the unminified build, `tmp/m5b-t6/prof.cpuprofile`: 1 109 ms in `CollapsedCodeOverlayWidget` creation, 786 ms self time in `_updateMaxMinWidth`]. The headless probe of the plan research had no such frame, so the cost is the change count, not the line count. Longest frame by change count before the fix, 100 000-line file, headless [code-trace+agent-check: `tmp/m5b-t6/regions-before.txt`]: WebKit 500 → 189 ms, 1 000 → 365 ms, 1 500 → 660 ms, 2 000 → 901 ms, 3 000 → 1 691 ms (Chromium 117 / 250 / 467 / 700 / 1 467 ms). **Fix:** the editor starts each pair with hidden regions off; after the pair's first diff it turns them on only when the diff has ≤ `FOLD_MAX_CHANGES` = 1 000 changes (`src/diff/options.ts`, `DiffViewer.tsx`). Monaco computes the regions also while the option is off, and the option only decides whether they show (`diffEditorViewModel` `unchangedRegions`), so turning it on in the diff handler, before the restore of order C, folds at once [code-trace]. Above 1 000 changes the unchanged lines stay shown (no notice). After the fix, headless [code-trace+agent-check: `tmp/m5b-t6/regions-after.txt`]: 1 000 changes 406 ms (WebKit) / 267 ms (Chromium), 3 000 changes 87 / 67 ms, the 199 999-line file 125 / 117 ms. Agent.
- Task 6 measurements, measurement bundle after the fix, window in front [code-trace+agent-check: logs in `tmp/m5b-t6/`]:
  - **Lines:** `limit:0:0` on `tmp/fixtures/diff-lines`: the 199 999-line file is text after 851 / 871 / 862 ms, longest frame 214 / 221 / 212 ms (gates 3 s, 500 ms: pass). `limit:0:1`: "too many lines" after 166 / 165 / 276 ms (gate 300 ms: pass); the call itself starts at ~50 ms (the store delay) and settles at ~150 ms. The Task 4 value 349 ms did not come again. Logs `limit-{0,1}-{1,2,3}.log`.
  - **Tab switch:** new fixture `tmp/fixtures/tabs-text` (three commits, each changes one 5 000-line text file every 40 lines; Codex chat-010 asked for three text diffs with a non-zero scroll), `tabs:0,1,2:0:200`: restore after the switch 247–264 ms, first visible line 200 / scrollTop 732 before and after on every return, longest frame 17–52 ms, in 3 of 3 valid runs (gate 300 ms: pass). One more run had no animation frames at all (window not in front: longest frame 0 ms, restore never ran) and was repeated. Logs `tabs-{2,3,4}.log`; the dev mode now logs the longest frame per switch.
  - **Parent switch:** `parent:0:1` on `history-50k` (merge `b318c73`): 288 / 272 / 276 ms (gate 500 ms: pass).
  - **Tabs:** `tabs-max:21` gave 20 tabs and the notice (Task 1). WebContent RSS, `tabs-max:1` / `tabs-max:20` on `history-50k`, 3 pairs: 120 / 124, 186 / 137, 117 / 140 MB, so 20 tabs minus 1 tab = +4, −49, +22 MB (gate 50 MB: pass). RSS varies by ±35 MB between runs of the same mode. Script `run-rss.sh`.
  - **Regression** `diffs:0:100` on `diff-large`, 2 runs: 0 `get_file_diff` calls during the moves, 1 after, frame p95 18 / 19 ms against idle 18 ms (+1 / +0 ms), 0 models, editors, workers after the close, no Git process 1 s later (pass).
  - **Bundle:** main chunk 378.16 kB against M5a 361.9 kB = +4.5 % (gate +5 %: pass, little margin).
- Task 6, heap check in headless Chromium (`tmp/m5b-heap/heap.cjs`: the check harness with CDP; `diffs:0:200:slow:pause` on the M5a dump `tmp/m5a-t6/data`; GC twice, `Runtime.getHeapUsage` and a heap snapshot at each pause; the editor worker through `Target.setAutoAttach`) [code-trace+agent-check: `chromium-plain.log`, `summary-chromium-plain.txt`]: page heap 15.6 MB at 10 loads, 17.3 MB at 200 loads (+1.7 MB; gate 10 MB: pass), 15.4 MB after the close; worker 0.8 MB at both pauses, and it is gone after the close. Counts by constructor (unminified build, so class names stay; a minified run gave the same heap sizes): `TextModel` 2 → 2 → 0, `DiffEditorViewModel` 1 → 1 → 0, `StandaloneDiffEditor2` 1 → 1 → 0, `PieceTreeTextBuffer` 2 → 2 → 0, `DisposableStore` 397 → 397 → 148; no type grows with the loads. Detached DOM nodes (V8 field `detachedness` = 2; Codex chat-011 msg-007 found that the first summary counted only names that start with "Detached " and so reported 0): 5 → 5 → 444 (self size 648 → 648 → 46 120 bytes). The 5 are Monaco's own (a DOMPurify `<form>`, the decoration CSS rule extractor). The 444 after the close are the old commit view (sidebar, file tree rows, editor host); the only strong path to them is Monaco's: the module-level `hoverDelegateFactory` closure → the editor's `InstantiationService` → `ScopedContextKeyService._domNode` = our editor host, and the host's parent links keep its detached subtree (`detached.cjs`, `detached-after-close.txt`). Each new `StandaloneCodeEditor` calls `setHoverDelegateFactory` again with its own services (`standaloneCodeEditor.js`, built line 125865), so Monaco holds only the last editor's host: one old view, replaced by the next editor, not growing with loads or closes [code-trace; not measured over several open-close cycles]. Recorded as a bounded limitation (Deferred). The one `DiffEditorWidget` and `CodeEditorWidget` left after the close are the class prototypes (held by `StandaloneDiffEditor2.prototype`), not instances (`who.cjs`). The largest growth from 10 to 200 is Blink's resource timing data (~0.3 MB). Result: no growing retention found in the measured heaps (page, and worker in Chromium) over the 10 → 200 loads; after the close, one detached commit view stays held by Monaco as above. Agent.
- Task 6 tools: `dev-options` now turns on `tauri/devtools` (the measurement bundle is inspectable in Safari); the normal build has no `devtools` feature [code-trace+agent-check: `cargo tree -e features -i tauri` with and without `--features dev-options`]. Dev mode suffix `:pause` (`diffs:N[:K][:slow][:pause]`; "paused at 10", "paused at K", "paused after close", 120 s each). `fileDiffCalls` keeps the start and end time of the last call for the `limit:` log. Agent.
- Codex review of Tasks 4–5 (chat-011 msg-003), both Minor, accepted after the failing probes [code-trace+agent-check]: a file return without a saved view brought back the old change index → the navigation state resets when the comparison key changes, and a restored view sets its change also when null; the step callback stayed in `devDiff.step` and the parent's ref after an unmount → cleared in the effect cleanup. Fix `33c7927`. Codex approved Tasks 4–5 and the fix (msg-005). Peer.
- User checks, first round (user, 2026-12-08; key log `tmp/m5b-t6/user-checks.log`): **check 2 failed** — after a commit tab, History showed the diff over its list. Cause: Monaco sets `visibility: visible` on its own elements (inline on each diff side and on the F7 panel, and the Find widget's `visible` class), which overrides the hidden view's `invisible`; since Task 2 the shared editor stays mounted while History is active [code-trace+agent-check: packaged `tmp/m5b-t6/a-back.png`, headless WebKit 611 visible elements in the hidden view]. Fix `a8279cb`, widened by Codex (chat-011 msg-011, Major: Find and F7 still showed) in `18467c0`: `[inert] .monaco-diff-editor, [inert] .monaco-diff-editor * { visibility: hidden !important }`; 0 visible elements for the normal, Find and F7 states, and the tab shows again with its scroll (`a-back-fix.png`, `a-tabs-fix.png`). Codex approved (msg-013). Check 4 passed. Check 1: the key log shows ⌥↓ / ⌥↑ reach the commit view's handler and return `change`, from the file tree (`target body`) and inside Monaco (`textarea.inputarea`); the user saw no effect because each `history-50k` file has one change. ⌘W closed the tab, ⌘W on History did nothing, ⇧⌘W closed the window. Check 3: the user read "Parent 2" as a switch to another commit; it is the designed comparison (the same commit against its second parent). Agent.
- User checks, second round on `tmp/fixtures/tabs-text` (125 changes per file), app built at `a8279cb` (user, 2026-12-08): check 2 (tabs, History) passed; ⌥↓ / ⌥↑ passed (counter and mark). So the ⌥ arrows backlog item is removed. Check 3 waits for the user on a merge commit (`tabs-text` has none, so "Compare with" did not show). User.
- User check 3 (merge, `history-50k` row 0): Parent 1 shows `f.txt`, Parent 2 shows `f.txt` and the deleted `side.txt`, as designed; after another tab and back, the merge tab still shows Parent 2. User.
- User check 5, Safari heap snapshots (user, 2026-12-08; measurement bundle at `18467c0` plus the window option below; `diffs:0:200:slow:pause` on `diff-large`; pauses logged 18:19:18, 18:22:13, 18:24:21; "diffs done: models 0, diff editors 0, workers 0"). The first two tries failed: a snapshot taken after the pause had ended, and a run that stalled while the Safari window covered GitView (WKWebView then runs no frames, and the mode waits for the diff). For the third try GitView opened beside Safari (`GITVIEW_WINDOW=960x640@552,30`; dev option `WxH@X,Y` added, Rust test `window_places`). Exports are in `tmp/` with the export time in the name; the agent matched them by content and copied them to `tmp/m5b-heap/safari/` (`at-10.json`, `at-200.json`, `after-close.json`, `at-10-small.json`) [code-trace+agent-check: `tmp/m5b-heap/safari-sum.py`, `summary-safari.txt`]. **Result: inconclusive.** The `at-10` export is a valid graph (154 241 node rows, 154 241 unique IDs), but `at-200` and `after-close` repeat node IDs with different types (168 514 rows / 156 844 IDs / 10 933 IDs with conflicting types; 150 662 / 137 332 / 11 043), e.g. ID 223343 is both an `Object` (32 bytes) and a `FunctionCodeBlock` (1 068 bytes) [code-trace+agent-check: Codex chat-011 msg-015, `tmp/review-chat011-safari/audit.txt`; re-counted by the agent]. So no live-heap number can be taken from them: the raw row sums (11.89 → 23.94 → 22.59 MB) are reproducible but not a measurement, and a first- or last-duplicate rule gives 15.01–23.00 MB at 200 loads. Whether capture, export or the engine causes the duplicates is not known. An earlier reading of the raw sums (growth only in compiled code, data +0.27 MB, "pass") was wrong and is withdrawn; Codex also showed that a `CodeBlock` type name alone does not prove a bounded engine cache. The packaged build has minified class names, so Monaco types cannot be counted in Safari, and the worker (likely the 0.73 MB target) was exported only at the first pause. The Chromium heap check (unminified, valid snapshots) stays the evidence for "no growing retention in the measured heaps"; the Safari gate is not passed. Agent. The user accepted the inconclusive Safari result as a limit of M5b, with a backlog item (`safari-heap-check-inconclusive.md`). User, 2026-12-08.
- The user accepted that a file with more than 1 000 changes is not folded, and asked for a backlog item for a notice. All M5b Deferred items go to `docs/backlog/` (also the M6 settings item), on branch `m5b-tabs`. User, 2026-12-08.
- Codex review of Task 6 `bc787fd` (chat-011 msg-007): no defect in the folding code; its React `DiffViewer` probe kept opened regions and the first visible line across a pair swap, a mode toggle and a later diff event, 1 000 changes fold and 1 001 do not, 0 models / editors / workers after unmount [code-trace+agent-check: Codex probe `tmp/review-chat011-t6/probe/`]. One Minor finding, accepted: the detached DOM count was wrong (corrected above). Peer.

## Deferred

Filed in `docs/backlog/` (user's choice, 2026-12-08): `diff-view-settings-not-saved.md` (saved diff mode, sidebar width, collapsed folders), `tab-switch-reads-the-file-again.md`, `tabs-no-reorder-or-bulk-close.md`, `inline-mode-added-file-shows-empty-removed-line.md`, `monaco-keeps-last-closed-commit-view.md`, `horizontal-scroll-restore-sometimes-zero.md`, `many-changes-file-not-folded-without-notice.md`, `locate-timing-test-flaky-under-load.md`, `safari-heap-check-inconclusive.md`. Older backlog items stay as they were (`details-drawer-has-no-cache.md`, `drawer-has-no-file-filter.md`, `drawer-open-long-frame.md`, `drawer-shows-no-time-zone-signature-or-notes.md`, `webcontent-memory-grows-130mb-with-50k-commits.md`, `app-icon-git-logo-with-fork.md`); the inspectable measurement bundle can serve the 50k-commit memory item. Saving open tabs to disk is not planned.

## Open questions

All seven decided by the user (2026-12-08): the recommended answers.

1. Maximum number of commit tabs, and what happens at the limit — recommended: 20; a new tab is refused with a notice in the tab bar, because closing the user's tabs by itself (least recently used) would lose their saved file and scroll without asking [inferred]. Alternative: close the least recently used tab.
2. Line limit per side — recommended: 200 000 lines (then "too many lines to compare"), because 200 000 lines take about 2 s and 300 000 take 3.6–3.8 s against the 3 s gate [code-trace+agent-check: probe; docs-trace: M5a packaged]. Alternative: 150 000 lines (about 1.2 s).
3. Repository switch — recommended: commit tabs close (each repository open starts with History only, as M5a), because the stores are per repository open and the commits of the old repository do not belong to the new one [code-trace: `historyMount.ts`]. Alternative: keep a tab set per repository for the app session.
4. ⌥↑ / ⌥↓ visible effect — recommended: the counter starts at "– / N", the first ⌥↓ goes to change 1, the current change gets a mark and is revealed only when off screen, because each press then changes something on screen [inferred from the backlog analysis]. Alternative: keep `1 / N` and only add the mark.
5. Page Up / Page Down in the commit list — recommended: move the selection by one page (and Home / End to the first / last loaded row), so the drawer follows and ↑ / ↓ go on from there [inferred]. Alternative: scroll the list only (as macOS list views), and keep the selection.
6. "Saved view state" — recommended: per app session in memory (tabs, files, parents, scroll); nothing on disk in M5b, because M6 owns saved preferences [docs-trace: roadmap M6].
7. RSS growth that stays after the heap check passes — recommended: record it as a known limitation with the numbers and keep the backlog item for WebKit memory, because a passing heap check means no growing retention in the measured heaps, and the cause of the rest remains unknown [inferred]. Alternative: block M5b until the RSS cause is found.
