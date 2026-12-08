# Plan: M5a — One commit view with a text diff

Status: done — Tasks 1–6, Codex approved both batches (`abb7099`, `16d9893`) and `f2295d7`; packaged checks 2026-12-08; user checks passed 2026-12-08. Updated: 2026-12-08.

Part of [roadmap](../roadmap.md), phase 3 (Inspect changes). Mock: `docs/mocks/index.html` (`openCommit()`, `tabbarHtml()`, `filesSidebarHtml()`, `commitMainHtml()`, the keydown handler; presets "Commit tab: side by side", "Commit tab: inline", "Rename and delete"). Git access: [ADR-002](../../adr/002-git-cli-backend.md). Branch: `m5a-diff` (made from `m4-details`; M1–M4 are not merged into `master` yet).

## Validation Commands

- `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`
- in `src-tauri/`: `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test`
- `npm run tauri dev` — run the app and check by hand
- Release measurement bundle (from the project root): `CARGO_TARGET_DIR=tmp/target-measure npm run tauri build -- --bundles app --features dev-options` → `src-tauri/tmp/target-measure/release/bundle/macos/GitView.app`
- Normal bundle: `npm run tauri build -- --bundles app`

Every task runs all the commands that apply at that point. A command passes only on **exit code 0** (`echo $?`), never on a count in its output.

## Goal

From roadmap M5a: "Commit tab for one commit: open by double-click on a commit, on a drawer file, or Enter. Changed files sidebar with filter; a click changes the diff." Rust "`get_file_diff(oid, parent, path)` — the path as M4 gives it (`pathBytes` hex for a name that is not UTF-8); old and new blob content as bytes, read with `cat-file` (no checkout filters). States: text, binary, too large, object not available (partial clone)." "Monaco diff editor, bundled locally (ESM + workers through Vite), no CDN. Check the packaged build offline under the app's CSP before M5b. Dispose models and workers when the view closes." "Side by side and inline; syntax highlight; line numbers; next / previous change. Whitespace changes shown; line-ending-only changes shown as a notice row." "Done when: I can open a commit and read the diff of each of its files, in the packaged app with no network."

## Keep

- Read-only rule (ADR-002). M5a adds two read-only Git commands, named in Design: `git --literal-pathspecs ls-tree -z --full-tree <rev> -- <path>` (one exact tree entry per side), and `git cat-file --batch-check` / `--batch` with object IDs on stdin. It also reuses the M4 checks (`show -s --format=%P`, `rev-parse --git-path shallow`, the shallow file). All run through the isolated environment (`GIT_OPTIONAL_LOCKS=0`, `GIT_NO_LAZY_FETCH=1`). No other new Git command.
- M4 behavior: `get_commit_details`, the drawer, its 50 ms delay and cancel rules, `comparisonBase`, path identity (`pathBytes`, segment keys), ↑ ↓ / Esc in the history.
- History session contract and the commit table (M2, M3).
- CSP for scripts, fonts, images and connections stays as it is. Only the style directives change, and only if the user accepts Open question 1.
- Our own code still sets styles only through React (CSSOM) and SVG presentation attributes. Monaco is the only exception (Design → CSP).

## Remove / Add

- Rust add:
  - `src-tauri/src/git/slot.rs`: the request slot taken out of `details.rs` (`Request`, `Slot`, claim, close, shutdown), with no change in behavior.
  - `src-tauri/src/git/file_diff.rs` and `file_diff_tests.rs`: `get_file_diff`, the `ls-tree` record parser, the decode step and its own slot.
  - Commands `get_file_diff` and `close_file_diff`.
- Rust change:
  - `details.rs` uses `slot.rs`. `get_commit_details` and `close_details` take a `slot` argument (`drawer` | `tab`), and Tauri state holds two `Details` slots. The M4 commit and base checks (`show -s --format=%P`, `is_boundary`) become a shared function that `file_diff.rs` also calls, with no change in M4 behavior.
  - `history.rs`: `History::shutdown` splits into cancel and wait, so all slots share one 1 s deadline on exit.
  - `runner.rs`: `Git::command` takes `AsRef<OsStr>` arguments, so a pathspec can hold bytes that are not UTF-8.
  - `process.rs`: `spawn_in_group` takes optional stdin bytes.
  - `lib.rs`: register the new commands; shut down all slots on exit.
- Frontend add:
  - `src/app/tabs.ts`: tab store (History plus at most one commit tab).
  - `src/app/fileDiff.ts`: diff store.
  - `src/views/commit/CommitView.tsx`, `ChangedFiles.tsx`, `DiffHeader.tsx`, `DiffViewer.tsx`.
  - `src/diff/monaco.ts`: lazy Monaco loader, workers, languages.
  - `src/services/diffText.ts`: line-ending and notice logic, language by file name.
  - Their tests.
- Frontend change:
  - `types.ts`: `FileDiff`, `DiffSide`, `TextEncoding`, `DetailsSlot`.
  - `git.ts`: `getFileDiff`, `closeFileDiff`, slot argument.
  - `intents.ts`: `claim()` closes all four slots.
  - `TabBar.tsx`: real tabs.
  - `AppShell.tsx`: both views, the inactive one hidden.
  - `FileTree.tsx` moves to `src/components/` with a controlled selection, a filter and a double-click.
  - `CommitTable.tsx`: double-click.
  - `CommitDrawer.tsx`: file double-click and an "Open in tab" button.
  - `useHistoryKeys.ts`: Enter, and silent while the commit tab is active.
  - `historyMount.ts`: the tab details store.
  - Dev modes (`GITVIEW_AUTOSCROLL=tab…`, `diffs…`).
- Dependency: `monaco-editor`, pinned exact (`0.58.0`, published 2026-11-23). No `@monaco-editor/react`.
- Config: `src-tauri/tauri.conf.json` CSP style directives (Design → CSP). ADR-004 (Monaco and the style CSP), written in Task 4 after the user answers Open question 1.
- Remove: nothing.

## Design

### Research before the plan (agent, Git 2.50.1, M-series Mac)

Probe repositories: `tmp/m5a-probe/build.sh` builds `repo`, whose two commits cover these cases: M text, CRLF → LF, trailing whitespace, binary with NUL, UTF-8 BOM, UTF-16LE BOM, Latin-1 bytes, an LFS pointer, `.gitattributes` with `eol=crlf` and a `filter=`, no final newline, an empty file deleted, symlink target change, mode change only, exact rename, a submodule update, a name with a newline, a name that is not UTF-8 (`lat\xe9.txt`), and an 18 MB `big.txt`. `partial` is a `--filter=blob:none` clone of it. Monaco probes are in `tmp/m5a-probe/monaco/` (scratch Vite 8.4.1 app, `serve.mjs` serves CSP variants, `run-csp.cjs` / `run-probe.cjs` drive Playwright WebKit 2370 and Chromium).

**Blob sides of one file, without a path in `cat-file`.**

- `git --literal-pathspecs ls-tree -z --full-tree <rev> -- <path>` (no `-r`) prints the one tree entry at that path: `<mode> <type> <oid>\t<path>\0`. It works for a name with a newline and for a name that is not UTF-8. A path with `*` is literal. A submodule gives `160000 commit <oid>` [code-trace+agent-check: `tmp/m5a-probe/repo`].
- A folder entry prints only itself: `040000 tree <oid>\ta`, 55 bytes, also when `a` holds 10 000 files [code-trace+agent-check: Codex's `tmp/m5a-review/path-prefix`, `main` and `main~1`]. So a file that became a folder, or the other way round, never produces large output. A path never ends with `/`, which would list the folder's children [inferred from Git's tree rules].
- A first draft used a literal-pathspec `diff-tree` limited to the file. Codex found that a pathspec `a` also matches the 10 000 files under `a/`: 1 120 101 bytes and 10 001 records, above the planned 1 MiB cap [code-trace+agent-check: Codex msg-003]. The M4 parser also drops the blob OIDs. So `ls-tree` replaces it.
- `diff-tree` (and `ls-tree`) do not prove that `oid` is a commit or that the base is one of its parents. `diff-tree --root` on a shallow boundary lists all 18 files as added [code-trace+agent-check: Codex on `tmp/m4-probe/shallow`]. So the reader runs the M4 commit and base checks first.
- About 13–15 ms per Git process on the 35 751-commit `lib-strapi` clone; the process start is most of it [code-trace+agent-check].
- `<rev>:<path>` specs are not used:
  - `HEAD:../x` makes `cat-file --batch-check` exit 128 and stop the whole batch [code-trace+agent-check].
  - `./` is read relative to the current directory [docs-trace: gitrevisions].
  - A submodule entry gives only `HEAD:sub missing`, with no gitlink OID [code-trace+agent-check].
- A submodule side has mode `160000` and its commit OID in the `ls-tree` record, so the view writes "Subproject commit <oid>" (as `git diff` does) and reads no object [code-trace+agent-check].

**Content.**

- `git cat-file --batch-check` and `git cat-file --batch`, with blob OIDs on stdin (one per line; OIDs have no newline):
  - A present blob gives `<oid> blob <size>\n<bytes>\n`.
  - An object that is not there gives `<oid> missing` and exit 0. That includes a blob that is not in a partial clone when `GIT_NO_LAZY_FETCH=1` is set [code-trace+agent-check: `tmp/m5a-probe/partial`].
  - With an OID on the command line, `cat-file blob` and `cat-file -s` exit 128 for the same missing blob ("bad file", "could not get object info"), so the batch form is the clean one [code-trace+agent-check].
- `cat-file --batch` gives the stored bytes:
  - A `filter.marker.smudge` script that writes a marker did not run.
  - `core.autocrlf=true`, `text eol=crlf` and `diff.external` changed nothing.
  - `cat-file --filters` was the positive control: it wrote the marker [code-trace+agent-check].
- An 18 MB blob is read in 27–34 ms [code-trace+agent-check].
- Line counts: numstat prints `-` (binary) for the UTF-16LE file [code-trace+agent-check]. Git's binary rule is a NUL in the first 8 000 bytes [docs-trace: Git `buffer_is_binary`, `FIRST_FEW_BYTES`].

**Monaco** (`monaco-editor` 0.58.0; research report in `tmp/m5a-probe/monaco/`, three claims re-checked by hand).

- **Package and loading.** 0.56.0 made the package tree-shakeable: `monaco-editor/editor`, `monaco-editor/features/<f>/register`, `monaco-editor/languages/definitions/<lang>/register`. Old `monaco-editor/esm/vs/...` imports no longer resolve; the worker is `monaco-editor/editor/editor.worker?worker` [code-trace+agent-check: CHANGELOG 0.56.0, `package.json` exports, both test builds].
- **`@monaco-editor/react` is not needed.** By default it loads `https://cdn.jsdelivr.net/npm/monaco-editor@0.55.1/min/vs`. With `loader.config({ monaco })` it skips the CDN, but it keeps its own model rules (it reuses models by path, calls `setValue` when props change, and forces `automaticLayout`) [code-trace]. A small wrapper of our own controls model disposal [inferred].
- **Styles: the strict CSP breaks Monaco.**
  - `createStyleSheet()` adds `<style>` elements at run time (`base/browser/domStylesheets.js:36–41`; the theme and `createCSSRule` use it), with no nonce support [code-trace+agent-check].
  - View lines, line numbers, decorations and diff view zones are HTML strings with `style="top:…"` set through `innerHTML` (`viewLine.js:135`, `viewLayer.js`, `lineNumbers.js`, `renderLines.js`) [code-trace+agent-check].
  - Under the current CSP: about 420 `style-src-attr` and 3 `style-src-elem` violations. All lines sit at top 0, with no token colors and no diff backgrounds. The worker still runs and computes the diff (13 line changes) [code-trace+agent-check: `results/webkit-slim.json`, screenshot `webkit-slim-A.png`].
  - Variants measured in WebKit and Chromium [code-trace+agent-check: `results/*.json`, `shots/*.png`]:

    | Variant | Result |
    | --- | --- |
    | `+ worker-src 'self' blob:` | Not needed; it changes nothing |
    | `style-src-attr 'unsafe-inline'` only | The layout works, but there are no colors (the theme `<style>` is blocked) |
    | `style-src 'self' 'unsafe-inline'` | Works, 0 violations |
    | `style-src 'self' 'unsafe-inline' 'nonce-…'` | Broken again: a nonce makes the browser ignore `'unsafe-inline'` |
    | `style-src 'self'; style-src-elem 'self' 'unsafe-inline'; style-src-attr 'unsafe-inline'` | Works, 0 violations, also with a nonce in `style-src` |
- **Tauri nonces.** Tauri 2.13 adds a nonce to `style-src` only when the HTML has `<style>` elements (`tauri-utils` 2.11.0 `html.rs:156` `inject_nonce(document, "style", …)`). Our `index.html` has none [code-trace].
- **Workers.** Vite emits the editor worker as a same-origin file, so `default-src 'self'` allows it [code-trace+agent-check].
- **Fonts.** The codicon `@font-face` points to a bundled `.ttf` (`font-src 'self'`), and it loaded under the working variants [code-trace+agent-check].
- **Bundle** (Vite 8.4.1, `assetsInlineLimit: 0`) [code-trace+agent-check: `sizes.sh`]:
  - Slim (`monaco-editor/editor` + diff editor feature + one language + `editor.worker`): JS 2.74 MB (gzip ≈ 0.72 MB), worker 0.33 MB, CSS 99 KB, codicon 151 KB.
  - Full import: 14.4 MB, of which 6.8 MB is the TypeScript worker.
- **Disposal.** After 20 cycles of create and dispose (diff editor and both models), `getModels()`, `getEditors()` and `getDiffEditors()` are all 0. At most one worker is alive. It stops when the model count reaches 0 (`_checkStopEmptyWorker`), or after 5 minutes idle (`STOP_WORKER_DELTA_TIME_MS`) [code-trace+agent-check: `results/webkit-probe-cycle-eol.json`, `editorWorkerService.js:43, 266–289`].
- **Defaults** (`common/config/diffEditor.js`) [code-trace+agent-check]:
  - `renderSideBySide` true, `useInlineViewWhenSpaceIsLimited` true (breakpoint 900 px).
  - `ignoreTrimWhitespace` **true**, so whitespace changes are hidden by default.
  - `maxComputationTime` 5000 ms.
  - `hideUnchangedRegions` off, `renderMarginRevertIcon` true, `originalEditable` false.
  - `maxFileSize` is not read by the standalone diff widget.
- **Line endings.**
  - Original with CRLF, modified with LF, same lines: `getLineChanges()` is `[]` and nothing shows, because the diff compares line contents [code-trace+agent-check].
  - A model with mixed endings is changed to one EOL, the majority (a tie gives LF) [code-trace+agent-check].
  - So Monaco cannot show line-ending changes; the notice row is the only way.
- **Large files** (WebKit, plain text, about 1.5 % of lines changed) [code-trace+agent-check: `results/webkit-probe-large.json`]:
  - 1 MB: 169 ms to `onDidUpdateDiff`, longest main-thread gap 62 ms.
  - 5 MB: 350 ms / 45 ms.
  - 20 MB: 1 818 ms / 122 ms.
  - With `maxComputationTime: 1`, 20 MB gives `quitEarly: true` and one change for the whole file.
  - Tokenization stops above 20 MB or 300 000 lines (`textModel.js:119–122`) [code-trace].
- **Not verified yet:** the real WKWebView with the `tauri://` scheme and the CSP that Tauri sends at run time. Task 4 checks that in the packaged app.

### CSP (Open question 1)

Monaco cannot run under `style-src 'self'` [code-trace+agent-check: research above]. Recommended change (only the style directives):

```
default-src 'self'; script-src 'self'; style-src 'self'; style-src-elem 'self' 'unsafe-inline'; style-src-attr 'unsafe-inline'; font-src 'self'; img-src 'self' data:; connect-src ipc: http://ipc.localhost
```

- `script-src`, `connect-src`, `font-src` and `img-src` do not change. So the script policy stays as it is, and remote subresource loads (also from a CSS `url()`) stay blocked [docs-trace: CSP3]. CSP is not a navigation policy; the app does not navigate.
- The split directives keep working if Tauri ever adds a nonce to `style-src` [code-trace+agent-check: variant measured].
- The risk that stays is CSS injection, which needs an HTML injection first. React escapes our text, and Monaco escapes file content into its token spans [inferred].
- The alternative is CodeMirror 6 (`@codemirror/merge`), which sets styles through constructed style sheets and CSSOM and may keep the strict CSP [docs-trace, not probed]. It is against roadmap Open question 5, and it would need its own research.

### Rust: `get_file_diff`

```rust
#[tauri::command]
pub async fn get_file_diff(epoch: u64, seq: u64, root: String, oid: String, parent: Option<String>,
                           path: PathArg, old_path: Option<PathArg>) -> AppResult<FileDiff>
```

```ts
export type PathArg = { text: string; bytes?: string };   // bytes = ChangedFile.pathBytes (hex)
export type TextEncoding = "utf-8" | "utf-8-bom" | "utf-16le" | "utf-16be" | "windows-1252";
export type DiffSide = {
  oid: string;            // blob OID, or the submodule commit OID
  kind: FileKind;
  size: number | null;    // null: submodule, or object missing
  text?: string;          // only in state "text"
  encoding?: TextEncoding;
};
export type FileDiff = {
  state: "text" | "binary" | "too_large" | "unavailable";
  old: DiffSide | null;   // null: the side does not exist (added file, root commit)
  new: DiffSide | null;   // null: deleted file
};
```

The frontend sends `path = { text: f.path, bytes: f.pathBytes }` and, for R, `oldPath` the same way (`ChangedFile.path` is the old path for D, as M4). Steps in `file_diff.rs`, each Git call through the request (spawn under its lock, as M4):

1. Check `oid` and `parent` (40 or 64 hex characters). Paths: hex decoded when `bytes` is set (bad hex → `git_failed`), else the UTF-8 text. Empty, holds NUL, starts or ends with `/`, or has an empty segment → `git_failed`. No spawn on a failed check.
2. Commit and base check, shared with M4 (Codex msg-003, finding 1): `show -s --format=%P --end-of-options <oid>^{commit} --`. Missing OID or not a commit → `commit_not_found`. `parent` must be one of the printed parents; `null` only when there are none; else `git_failed` "The comparison base is not a parent of this commit.". No parents → the M4 `is_boundary` check (shallow read between two `%P` reads; a deepen in between → `history_changed`). A boundary → `git_failed` "The changes of this commit are not known (shallow clone)." The UI never asks for it, because a boundary has no files. This is the M4 metadata step without `%B` and without the file list.
3. Sides: one `git --literal-pathspecs ls-tree -z --full-tree --end-of-options <rev> -- <path>` per side, deadline 10 s, 64 KiB output (one entry is below 200 bytes plus the path [inferred]):
   - new side: `<oid>` and `path`;
   - old side: `<parent>` and `oldPath` (when given) or `path`; no old side for a root commit (no `ls-tree` run).
   - Parse `<mode> SP <type> SP <oid> TAB <path> NUL` into a record that keeps the mode, type, full OID and path bytes (Codex msg-003, finding 2). More than one record, a path whose bytes differ from the request, or a bad field → `git_failed` (unknown format).
   - No record, or a `tree` record (a file that is a folder on this side) → the side does not exist (`null`).
   - Mode `100644` / `100664` / `100755` / `120000` with type `blob`, or `160000` with type `commit`; anything else → `git_failed`.
   - Both sides `null` → `git_failed` "This file is not in this commit or its parent." (a frontend bug).
4. Submodule side: `text = "Subproject commit <oid>\n"`, `size: null`, no read.
5. `git cat-file --batch-check` with the blob OIDs of both sides on stdin, one per line (deadline 10 s, 64 KiB):
   - Exactly one output line per input OID, in order. Each is `<same oid> blob <size>` (size a decimal number) or `<same oid> missing`; anything else → `git_failed` (unknown format).
   - Any `missing` → state `unavailable`, sizes `null` for the missing sides, no content.
   - A size above `MAX_SIDE_BYTES` (8 MiB since the Task 6 measurement; 10 MiB in Open question 5) → `too_large`, with the sizes; no `--batch` run.
6. `git cat-file --batch` with the same OIDs (deadline 20 s, limit = the sum of the sizes plus 1 KiB). For each OID in order: the header `<same oid> blob <same size>`, then exactly `size` bytes and `\n`; nothing after the last one. A wrong header or framing → `git_failed`.
   - A side that became `missing` between the two calls (a `gc` in between) → `unavailable`.
7. Per side: a UTF-16 BOM (`FF FE` / `FE FF`) → decode UTF-16 (`String::from_utf16_lossy`), BOM removed. Else a NUL in the first 8 000 bytes → state `binary` (no text for either side). Else a UTF-8 BOM → removed, `utf-8-bom`. Else valid UTF-8 → `utf-8`. Else → Windows-1252, decoded with a 32-entry table for 0x80–0x9F (no new crate; Open question 3).
8. Return. A symlink side is its target text (kind `symlink`). An LFS pointer is shown as the pointer text (no LFS call).

Process count for a modified small file: `show` + 2 `ls-tree` + 2 `cat-file` = 5, about 65–75 ms at 13–15 ms each [inferred from the `lib-strapi` timings]. A root commit or a boundary check adds or removes some. The Task 6 gate includes all checks.

**Stdin.** `spawn_in_group` with input writes it and closes stdin before the output is collected. A write error (the child closed stdin early) kills the group and reaps the child, then returns `git_failed` [inferred; tested with a forced write error through a test hook].

`binary` is decided from content, as Git does without attributes. A `-diff` or `binary` attribute does not hide text (Open question 6) [inferred].

### Request slots

M4 has one `Details` slot per app. The commit tab reads its own details while the drawer keeps its own, and file diffs must not cancel either. So `slot.rs` takes out the M4 slot (claim by `(epoch, seq)`, cancel with process-group kill under the lock, ownership check before each spawn and before the return, `close`, shutdown ≤ 1 s with retired requests), with no change in behavior. M4 tests stay and pass.

There are four slots:

- `Details` × 2: `drawer` and `tab`. `get_commit_details` and `close_details` take `slot: "drawer" | "tab"`.
- `FileDiffs` × 1, with `get_file_diff` and `close_file_diff`.
- History (M2), which does not change.

The intent counter is shared, so each slot's newest id stays monotonic [code-trace: `intents.ts`]. `intents.claim()` sends `close_history`, `close_details(drawer)`, `close_details(tab)` and `close_file_diff` with `(epoch, 0)`.

**Exit.** On `RunEvent::Exit`, the app first cancels all four slots (no new claims, current and retired groups killed), then waits for them with **one** shared deadline of 1 s. Today `History::shutdown` and `Details::shutdown` each wait up to 1 s in sequence, which does not meet a 1 s total [code-trace: `lib.rs`, `details.rs` `shutdown`; Codex msg-003]. So each slot gets `cancel_all()` and `wait_until(deadline)`.

### Tabs (M5a scope; Open question 2)

`src/app/tabs.ts` (Zustand, one per opened repository; made and disposed with the history store in `historyMount.ts`):

- State: `{ active: "history" | "commit", commit: CommitTab | null, diffMode: "split" | "inline" }`, where `CommitTab = { commit: Commit, fileKey: string | null, filter: string, collapsed: Set<string> }`. `Commit` is the list row object (`oid`, `parents`, `subject`, `author`, `time`), so the header renders at once.
- `open(commit, fileKey?)`:
  - Another OID replaces the commit tab and its state.
  - The same OID only activates the tab and, when a file is given, selects it.
  - M5b adds more tabs, deduplication by repository + OID, ⌘W and ⌘1…9.
- `close()` (✕ on the tab) → `active = "history"`, `commit = null`.
- `activate(id)` (a click on a tab).
- The base is `comparisonBase(commit.parents, 0)` (first parent). M5b adds the selector.
- `diffMode` is per app session (saved in M6).
- Repository switch: the stores are made again (AppShell key); `refresh()` keeps the commit tab (commits do not change).

**Both views stay mounted.** AppShell renders `HistoryView` and `CommitView` as two full-size wrappers (`absolute inset-0`) that overlap in one `relative` area, both inside the same repository-keyed lifetime. The inactive wrapper gets `invisible` (visibility hidden, so it keeps its layout box and its scroll position) and `inert`. `visibility: hidden` alone keeps a normal layout box, so the overlap is needed (Codex msg-003). So the history keeps branch, selection, drawer and scroll when I come back, and the commit view keeps Monaco alive while I look at the history [inferred; Task 3 checks the history scroll position after a switch]. `useHistoryKeys` does nothing while the commit tab is active.

**Open actions**, all `open(commit, fileKey?)`:

- Double-click on a commit row (the first click already selects it). The first file is the first file row of the tree, in tree order.
- Enter in the history (no modifier, not in an editable field) for the selected commit.
- Double-click on a file in the drawer.
- An "Open in tab" button in the drawer header (mock proposal, roadmap Decisions).

### Commit view

Layout from `filesSidebarHtml()` and `commitMainHtml()`:

- **Sidebar (240 px)** (`ChangedFiles.tsx`):
  - "Changed files (N)", subject, short hash · author · date.
  - The merge notice "Compared with first parent `abc1234`" (the selector is M5b).
  - The filter field "Filter files".
  - The file tree: M4 `FileTree`, moved to `src/components/`, with a controlled `selected` key, `onSelect`, `onOpen` (double-click, for the drawer), and `filter`.
  - The filter matches the display path, case-insensitive substring. While a filter is set, the folders that hold a match are open, whatever their saved state.
  - Boundary commit: "The parent commit is not in this shallow clone, so the changes are not known." Empty commit: "No changed files". Loading after 150 ms, or the error with Retry (M4 texts).
- **Details** come from a second details store (`createDetailsStore` with the `tab` slot), keyed by OID and base.
- **Diff header (46 px)**:
  - Status letter, folder (muted) + file name, "← old path" for R, `+a −d`.
  - Change counter `n / N` with ↑ / ↓ buttons (titles "Previous change (⌥↑)", "Next change (⌥↓)").
  - "Side by side" / "Inline" switch.
  - Column titles in side-by-side mode: "Parent · `abc1234` · old path" or "File did not exist"; "Commit · `def5678`" or "File deleted".
- **Notice rows** between the header and the editor (`diffText.ts`, unit-tested):
  - **Line-ending change** (Codex msg-003, finding 4): the decoded strings differ, and they are equal after every CRLF and lone CR becomes LF. Counts alone cannot decide it: `a\r\nb\nc\r\nd` and `a\nb\r\nc\r\nd` have the same counts, and Monaco shows them as equal [code-trace+agent-check: Codex `tmp/m5a-review/browser-results.json`]. Notice: "Only line endings changed: CRLF → LF". The kinds come from per-side counts of CRLF, LF and lone CR ("mixed" when a side has more than one kind; "mixed → mixed" for the permutation). No "No text changes" notice then.
  - A file with text changes (the normalized strings differ): "Line endings also changed: CRLF → LF" only when both sides have one kind each and the kinds differ. When a side is mixed, the neutral notice "Mixed line endings (shown as LF)", because a mixed side can change text and keep its EOL sequence (`a\r\nb\nc\r\nd` → `A\r\nb\nc\r\nd`) (Codex msg-005).
  - **Editor input is LF.** The view normalizes both texts to LF before it creates the models, so Monaco never picks a side's EOL by majority (a CRLF majority gives CRLF models) [code-trace+agent-check: research and Codex]. Copy from the editor then gives LF.
  - Strings equal (no text and no line-ending change): "Only the file mode changed: file → executable" (or the kinds of a T), or "Renamed without changes", or "No text changes".
  - A BOM or encoding change alone (strings equal after decode, encodings differ): "Only the encoding changed: UTF-8 → UTF-8 with BOM". An added or deleted empty file: "Empty file added" / "Empty file deleted". These stay apart from the mode-only case.
  - Encodings differ, or a side is not UTF-8: "Shown as Windows-1252: the file is not valid UTF-8" / "Encoding changed: UTF-8 → UTF-16LE".
- **States instead of the editor**:
  - `binary`: "Binary file — not shown", with both sizes.
  - `too_large`: "This file is too large to show (12.3 MB; limit 8 MB)".
  - `unavailable`: "The file content is not in this partial clone." (no fetch, ADR-002).
  - Error with Retry; delayed "Loading…".

### Diff store (`src/app/fileDiff.ts`)

`createFileDiffStore(root, deps)`, made with the tab store, `dispose()` with it. State `{ key, diff, error, loading }`; actions `show(key, file, oid, base)`, `retry()`, `clear()`. Key = OID + base + file key. It follows the M4 details store rules:

- 50 ms delay, so a held ↑ / ↓ in the files sidebar reads only the file where it stops.
- A new generation per key.
- A key change while a read is active sends one `close_file_diff` at once.
- `cancelled` is dropped silently.
- `clear()` / `dispose()` close.

No cache in M5a: a read is about 65–75 ms [inferred: 5 Git processes at 13–15 ms].

### Monaco wrapper (`src/diff/monaco.ts`, `DiffViewer.tsx`)

- **Loading.** `loadMonaco()` makes one dynamic `import()` of a module that imports:
  - `monaco-editor/editor`;
  - the diff editor feature registers;
  - all `languages/definitions/*/register` entries (each tokenizer is its own lazy chunk);
  - and that sets `self.MonacoEnvironment = { getWorker: () => new EditorWorker() }` (`?worker`).

  No language-service workers (TypeScript, CSS, HTML, JSON). The main bundle does not grow; the first commit tab loads the chunk [inferred; Task 4 measures].
- **Editor.** `DiffViewer` creates one diff editor when it mounts. Options:

  | Option | Value |
  | --- | --- |
  | `readOnly` | `true` |
  | `originalEditable` | `false` |
  | `renderSideBySide` | from `diffMode` |
  | `useInlineViewWhenSpaceIsLimited` | `false` (the switch decides) |
  | `ignoreTrimWhitespace` | `false` (whitespace changes shown) |
  | `renderIndicators` | `true` |
  | `renderMarginRevertIcon` | `false` |
  | `hideUnchangedRegions` | `{ enabled: true, contextLineCount: 3 }` (the mock's "N unchanged lines" rows; Open question 4) |
  | `diffAlgorithm` | `"advanced"` |
  | `maxComputationTime` | `5000` |
  | `minimap` | `{ enabled: false }` |
  | `scrollBeyondLastLine` | `false` |
  | `automaticLayout` | `true` |
  | `fontFamily` / `fontSize` | JetBrains Mono (bundled) / 12 |
  | `theme` | `vs` |
- **Files.** On a file change it creates two new models from the LF texts, with the language from the file name: Monaco's registry, by extension and file name, else `plaintext`. Then `setModel`, then it disposes the old models. Each model pair has a generation; an `onDidUpdateDiff` of an older pair is ignored, so a late event cannot set the counter of the next file (Codex msg-003, Minor).
- **Late load.** `loadMonaco()` can still be pending when the tab closes or the repository changes. The component checks that it is still mounted after the `await`; if not, it creates no editor and no model.
- **Close.** On unmount (tab closed, repository switch) it disposes the editor and its models. `monaco.editor.getModels().length` is then 0. The worker stops when the model count reaches 0, through a zero-delay scheduler, so not in the same task as the dispose; in Codex's WebKit check models, editors and workers were all 0 within 100 ms [code-trace+agent-check: probe, Codex msg-003].
- **Change list.** It comes from `getLineChanges()` after `onDidUpdateDiff`. The `n / N` index is ours: next and previous reveal the change in the center of the modified side, or of the original side for a pure deletion. ⌥↓ / ⌥↑ do the same.
- **Pin.** `getLineChanges()` is marked deprecated in the widget, which is one more reason to pin the exact version [code-trace].
- **`quitEarly`.** It is read through the internal `getDiffComputationResult()` behind a guarded type. When it is true: "The diff took too long; the file is shown as one change."

### Keyboard (commit tab)

A `keydown` listener while the commit tab is active. It ignores events from editable targets and from inside the Monaco editor, so Monaco's own cursor keys work there.

- ↑ / ↓: the previous or next **file row** of the visible tree (filter and collapse apply), with `preventDefault`.
- ⌥↑ / ⌥↓: previous or next change; this also works from inside the editor. In read-only Monaco, ⌥↑ / ⌥↓ (move line) are not bound [inferred: the command needs a writable model; Task 5 checks it].
- Esc in the filter only leaves it (M4 rule).
- Enter in the history opens the tab (above). ⌘W and ⌘1…9 come in M5b.

### Dev modes (debug and `dev-options` builds only)

- `GITVIEW_AUTOSCROLL=tab:N[:F]`: after the first page, select row N, open it in the commit tab, and select file F (index in tree order, default 0); log `[gitview-dev] diff shown …` with times. This is the way to screenshot the commit view without input. `tab:N[:F]:back` also activates History again 2 s later and logs the table's `scrollTop` before and after.
- `GITVIEW_AUTOSCROLL=diffs:N[:K]`: open row N, then move the file selection K times (default 100) at 33 ms; log the frame times (as M4 `step`), the number of `get_file_diff` calls started, finished and cancelled, and at the end the Monaco counts (`getModels`, `getDiffEditors`) after the tab is closed by the mode.

### Measurements (Task 6)

Fixture `tmp/fixtures/diff-large` (made by a Rust `#[ignore]` test `diff_fixture`, as M4 `details_huge`) has:

- 1 MB, 5 MB and 9.9 MB text files changed in about 1.5 % of lines;
- an 11 MB file (above the limit);
- one 1 000-file commit;
- binary and CRLF files.

Gates (release measurement bundle; frame gaps from rAF timestamps):

- **Rust** `get_file_diff`, all checks included (`show`, 2 `ls-tree`, 2 `cat-file`): the median of 20 runs of a small modified file ≤ 100 ms; the 9.9 MB pair ≤ 300 ms.
- **First commit tab** after app start (Monaco chunk load + first diff of a small file): ≤ 1.5 s, no frame gap > 500 ms.
- **File switch**, timed from the selection action (before the 50 ms delay) to the `onDidUpdateDiff` of the matching model pair. Small file: ≤ 300 ms. 5 MB: ≤ 1.5 s. 9.9 MB: ≤ 3 s. A file of 300 000 short lines and a file with one 2 MB line, both below the byte cap: ≤ 3 s. No frame gap > 500 ms in any case.
- **`diffs:N` with 100 moves at 33 ms:**
  - at most 5 `get_file_diff` calls started during the moves, and exactly 1 after the last move;
  - frame p95 not more than 2 ms above the idle p95;
  - no Git process 1 s later;
  - after the mode closes the tab and waits 500 ms: `getModels() = 0`, `getDiffEditors() = 0`, and live editor workers = 0 (the dev mode wraps `getWorker` to count created and terminated workers).
- **Memory.** `diffs:N:200:slow` loads 200 files one after the other, each one completed (`onDidUpdateDiff`) before the next, over the files of the 1 000-file commit in tree order, then waits 5 s. WebContent RSS (`ps -o rss`) after 200 loads, minus after 10 loads (same wait): ≤ 60 MB. WebContent processes are XPC services with parent PID 1, so the parent PID does not identify them (Codex msg-005). The PID is the `com.apple.WebKit.WebContent` process that appears after a controlled launch and is gone after the app quits (process lists before launch, during the run and after quit). It is recorded with both samples. If more than one candidate fits, the measurement is recorded as unavailable; no other app's process is used.
- **Bundle.** Main entry chunk within ±5 % of M4. The Monaco chunk + worker + CSS + font are listed in Decisions.

A gate is checked only after the numbers are in Decisions; a miss gets a fix or a recorded decision before the step is checked. If the 9.9 MB gate fails, `MAX_SIDE_BYTES` goes down to the largest size that passes, and that is recorded.

## Tasks

One task = one commit; each commit keeps the app working and the checks green. Review batches (option B): Tasks 1–3, then Tasks 4–6.

### [x] Task 1: `get_file_diff` in Rust (reader only)

#### Steps:

1. [x] `runner.rs`: `Git::command` with `AsRef<OsStr>` arguments. `process.rs`: `spawn_in_group` with optional stdin bytes, written and closed before the output is collected (input ≤ 200 bytes, below the pipe buffer [inferred]); a write error kills and reaps the child. `details.rs`: the commit and base check (`%P`, `is_boundary`) as a shared function, M4 behavior unchanged.
2. [x] `file_diff.rs`: checks, the commit and base check, the `ls-tree` side reads and their parser (full OIDs kept), submodule text, `--batch-check`, `--batch` with framing checks, the binary / encoding decode, states (Design → Rust). `FileDiff`, `DiffSide`, `PathArg`, `TextEncoding` in Rust and `types.ts`.
3. [x] Fixture: a new versioned `tmp/rust-tests/file-diff-fixture-v1`, built as the probe `build.sh`, plus a `blob:none` partial clone. Tests:
   - M text → both texts.
   - A (old `null`), D (new `null`), root commit (`parent` null).
   - Rename by `oldPath` → old text from the old path.
   - M and T → two different OIDs; A and D → the absent side `null`; a rename → old OID from the old path; a submodule → both commit OIDs.
   - A four-byte file `a` deleted and 10 000 files added under `a/` (and the reverse, folder → file) → the file opens, each `ls-tree` output below 200 bytes (Codex's `path-prefix` case).
   - Commit and base: a tree OID → `commit_not_found`; a commit that is not a parent as base → `git_failed`; `null` base for a commit with parents → `git_failed`; a shallow boundary → `git_failed` "not known" and no `ls-tree` run (counting fake Git); a deepen between the shallow read and the second `%P` read → `history_changed`.
   - A name with a newline; a name that is not UTF-8 by `bytes`; three colliding names (`lat\xe9`, `lat\xff`, UTF-8 `lat\xef\xbf\xbd`) → each gets its own content.
   - A path with `*` is literal.
   - Binary (NUL) → `binary`, no text.
   - UTF-8 BOM, UTF-16LE and UTF-16BE with BOM → text and encoding.
   - Latin-1 bytes → `windows-1252`, `é` correct; bytes 0x80 and 0x9F map by the table.
   - Symlink → target text; submodule → "Subproject commit"; mode change only → equal texts.
   - LFS pointer → pointer text.
   - `.gitattributes` `eol=crlf` + `filter=` + `core.autocrlf=true` + `diff.external` marker scripts → stored bytes, no marker (with a positive control).
   - A size above a lowered test limit → `too_large` with sizes and no `--batch` run (counting fake Git).
   - Partial clone → `unavailable`.
   - A fake Git whose `--batch` says `missing` after `--batch-check` said present → `unavailable`.
   - Fake Git framing errors → `git_failed`: `--batch-check` with another OID, a type `tree`, a size that is not a number, one line too few or too many; `--batch` with a wrong size, a short body, a missing `\n`, extra bytes at the end.
   - A forced stdin write error (a test hook makes the write fail after the spawn) → the group is killed and the child reaped, `git_failed`, no process left. A fake Git that exits without reading stdin is a separate test (missing output, child reaped); it does not prove the write-error branch, because the small write can fit in the pipe buffer (Codex msg-005).
   - Unknown OID → `commit_not_found`; a path absent from both trees → `git_failed`; a path that is in both trees and unchanged → `text` with equal sides (not an error); bad hex → `git_failed` without a spawn; slow fake → `git_timeout`.

#### Verification & Tests

- `cargo test`, clippy, fmt; `npm run typecheck`.

### [x] Task 2: Slots, commands, TypeScript services

#### Steps:

1. [x] `slot.rs` out of `details.rs` (no behavior change; M4 slot tests move or stay and pass). Two `Details` slots, `drawer` and `tab` (`slot` argument), and a `FileDiffs` slot. Commands `get_file_diff` and `close_file_diff`; registered in `lib.rs`; all slots shut down on exit.
2. [x] `git.ts`:
   - `getFileDiff(intent, root, oid, parent, path, oldPath)` and `closeFileDiff(intent)`;
   - `getCommitDetails` / `closeDetails` with `slot`;
   - `intents.claim()` closes all four;
   - the drawer details store uses `drawer`.
3. [x] Tests:
   - A newer `get_file_diff` cancels an older slow one: the old call returns `cancelled` within 1 s, and its process group is gone.
   - A `tab` details read does not cancel a `drawer` read, and the other way round. A file diff read cancels neither.
   - `close_file_diff` stops a slow read.
   - Exit with slow reads in all four slots (History included) returns within about 1 s in total: all are cancelled first, then one shared deadline.
   - `intents.claim()` sends four closes.
   - The drawer store still sends `drawer`.

#### Verification & Tests

- All validation commands pass. No Git process is left after the tests (`ps -axo pid,comm,args | awk '$2 ~ /(^|\/)git$/'`, empty).

### [x] Task 3: Tab store, commit tab shell, open actions

#### Steps:

1. [x] `tabs.ts` (Design → Tabs) and the tab details store (`tab` slot), made and disposed in `historyMount.ts`. `TabBar.tsx` shows History and the commit tab: icon commit or merge, short hash, subject, ✕, active mark (mock `tabbarHtml`). AppShell keeps both views mounted; the inactive one is `invisible` + `inert`.
2. [x] `FileTree` to `src/components/` with controlled selection, `onOpen` and `filter`. `CommitView` with `ChangedFiles` (header, filter, tree, notices, states) and a placeholder main area that names the selected file (Monaco comes in Task 4). Open actions:
   - double-click on a commit row;
   - Enter (`useHistoryKeys`, silent while the commit tab is active);
   - double-click on a drawer file;
   - the "Open in tab" button.
3. [x] Tests:
   - `open` replaces the tab for another OID, only activates it for the same OID, and selects the given file;
   - `close` goes back to History;
   - the history store keeps selection and drawer through a switch (the store is not disposed);
   - Enter with no selection does nothing; Enter in an input does nothing;
   - ↑ / ↓ go to the history only while History is active;
   - a double-click opens the tab with the first file in tree order;
   - a drawer file double-click opens that file;
   - the filter shows matching files and their folders, opens collapsed folders while it is set, matches case-insensitive, and keeps the selected key when the row is hidden;
   - a boundary and an empty commit show their texts;
   - the tab details read uses the `tab` slot and base `parents[0]`;
   - closing the tab clears that store (one close is sent).

#### Verification & Tests

- All validation commands pass. Dev app on `tmp/m5a-probe/repo` with `GITVIEW_AUTOSCROLL=tab:0` (the mode comes in this task): a screenshot of the commit tab; then `tab:0:0:back` on `tmp/fixtures/history-50k` after a scroll by the mode, and check that the history scroll position stays (log `scrollTop` before and after).

— Review batch 1 (Codex): Tasks 1–3. —

### [x] Task 4: Monaco diff viewer, CSP, packaged offline check

#### Steps:

1. [x] If the user accepted Open question 1: ADR-004 (`workflows:record-decision-made`): Monaco bundled locally, and the style CSP change. Add `monaco-editor@0.58.0` (exact). `src/diff/monaco.ts` (lazy loader, worker, language registers). CSP in `tauri.conf.json` (Design → CSP).
2. [x] `DiffViewer.tsx` (Design → Monaco wrapper), the diff store (`fileDiff.ts`), and `DiffHeader` (status, path, counts, column titles, mode switch; counter wiring in Task 5). The `binary`, `too_large`, `unavailable`, error and loading states replace the editor.
3. [x] Packaged checks with the measurement bundle on `tmp/m5a-probe/repo` (`tab:0:F` for several F):
   - no `csp:` log line;
   - the diff shows: screenshot, line positions not all at top 0, colors on;
   - `getModels()` is 0 after the tab closes.

   Status (2026-12-08): done in the packaged app with the window brought to the front (Decisions, "Packaged-app checks"); the earlier headless runs stay as supplementary evidence.

   Positive control: a bundle built with the old CSP logs `csp:` lines and shows the broken layout. The normal bundle builds. List all URLs in the built `dist` that start with `http` (only license and comment text is allowed, no loads) [inferred: CSP blocks remote loads anyway].
4. [x] Tests (Monaco mocked through `src/diff/monaco.ts`):
   - a file change creates two models and disposes the old two;
   - unmount disposes the editor and the models;
   - the language comes from the file name;
   - the store: delay, cancel, a key change closes an active read, `cancelled` is silent, retry;
   - the states render their texts;
   - side-by-side ⇄ inline sets `renderSideBySide`;
   - models get LF text when the input has CRLF;
   - close or repository switch while `loadMonaco()` is pending → no editor and no model after the load ends;
   - close while a `get_file_diff` is pending → the late result is dropped;
   - a file change while the first diff is still computing → the late `onDidUpdateDiff` of the old pair does not set the counter.

#### Verification & Tests

- All validation commands pass, and the packaged checks above.

### [x] Task 5: Notices, change navigation, keyboard

#### Steps:

1. [x] `diffText.ts`: EOL counts and notices, encoding notices, the "no text changes" kinds (Design → Commit view). Notice rows in `CommitView`.
2. [x] Change counter and ↑ / ↓ buttons, ⌥↑ / ⌥↓; ↑ / ↓ file moves in the commit tab (Design → Keyboard); the `quitEarly` notice.
3. [x] Tests:
   - CRLF → LF only: the line-ending notice and no other notice;
   - `a\r\nb\nc\r\nd` vs `a\nb\r\nc\r\nd` (equal counts) → "Only line endings changed", never "No text changes";
   - a CRLF-majority mixed file → models are LF, notice "mixed";
   - `a\r\nb\nc\r\nd` → `A\r\nb\nc\r\nd` (text change, same EOL sequence) → "Mixed line endings (shown as LF)", never "Line endings also changed";
   - text changes plus a line-ending change → "Line endings also changed";
   - BOM only, encoding only, empty file added / deleted → their own notices, not the mode-only one;
   - a mode change only; a rename without changes;
   - Windows-1252 and UTF-16 notices;
   - the counter moves and stops at both ends; it resets on a file change;
   - ↑ / ↓ skip hidden (filtered, collapsed) rows;
   - keys from the filter input and from inside the editor do not move files;
   - ⌥↑ / ⌥↓ work from inside the editor.

#### Verification & Tests

- All validation commands pass. Dev app screenshots (`tab:N:F`) of the probe commit: CRLF, whitespace, UTF-16, Latin-1, mode, rename, submodule, symlink, binary, too large (`big.txt` at 18 MB), deleted, added; `partial` → unavailable. Compare with the mock presets "Commit tab: side by side" and "Commit tab: inline".
- Status (2026-12-08): done in the packaged measurement bundle: all 15 probe files in side-by-side mode (`tmp/m5a-pkg/probe/`), and `tmp/m5a-probe/partial` `tab:0:12` → "The file content is not in this partial clone." (`tmp/m5a-pkg/partial.png`, 0 `csp:` lines). Inline mode was checked only headless (`tmp/m5a-t5/inline.png`); the user check switches modes in the packaged app.

### [x] Task 6: Measurements, user checks, roadmap

#### Steps:

1. [x] `diff_fixture` builds `tmp/fixtures/diff-large` (Design → Measurements); `diffs:N[:K]` dev mode.
2. [x] Measure all gates; numbers into Decisions; a miss gets a fix or a recorded decision.
   Status (2026-12-08): all gates measured in the packaged app (Decisions). Misses with recorded decisions: 300 000 lines (M5b editor limits), memory (M5b heap check; user decision), main chunk +8.6 % (own code); the 9.9 MB frame miss lowered `MAX_SIDE_BYTES` to 8 MiB.
3. [x] Roadmap: M5a status and plan link; Deferred items moved to M5b / M6.

#### Verification & Tests

- All validation commands pass, measurements recorded.
- User checks:
  - [x] Open a repository with merges and renames. Open a commit by double-click, by Enter, and by a double-click on a drawer file. Click through its files, use the filter, ↑ / ↓, ⌥↑ / ⌥↓ and the counter buttons, and switch side by side / inline. Go back to History: branch, selection, drawer and scroll are as before.
  - [x] Packaged `.app` (normal build) with Wi-Fi off: open a commit and read the diff of each of its files. Select text in the diff and copy it with ⌘C.

— Review batch 2 (Codex): Tasks 4–6. —

## Decisions

- Plan approved by the user, with the recommended answers to Open questions 1–6 (Monaco with the split style CSP, recorded as ADR-004 in Task 4; one replaceable commit tab; Windows-1252 fallback; folded unchanged regions; 10 MiB per side; content decides text vs binary). Implementation in autopilot mode with Codex review, option B; the user checks stay for the user. User, 2026-12-08.
- Branch `m5a-diff` from `m4-details`; merging M1–M4 into `master` waits for the user. Agent, 2026-12-08.
- Blob sides from one `ls-tree` per side (one exact tree entry, bounded output), and content from `cat-file --batch` by OID. This is path-free in `cat-file`, gives submodule OIDs, and a clean `missing` in partial clones. Not `<rev>:<path>` (exit 128 on `../`, `missing` for submodules), not a pathspec `diff-tree` (descendant records, Codex finding 3), and not blob OIDs in the M4 payload (about +9 MB of JSON for a 100 000-file commit) [code-trace+agent-check: probes; inferred: payload]. Agent.
- `--batch-check` before `--batch`, so a too-large side is never read, and the sizes can be shown [inferred]. Agent.
- Decode in Rust (UTF-8, BOMs, UTF-16, Windows-1252 table) and send strings in JSON, not bytes. This needs no new crate and is tested in Rust [inferred]. Agent.
- `monaco-editor` ESM with our own wrapper, not `@monaco-editor/react`. That package loads from a CDN by default and keeps its own model rules [code-trace]. Agent.
- Separate slots for the drawer details, the tab details and the file diff, so none cancels another [inferred from the M4 slot rule]. Agent.
- Codex plan review (chat-007 msg-003), all findings accepted by agent after checking them [code-trace+agent-check]:
  - (Major) `diff-tree` does not check the commit, the base or a shallow boundary → the reader runs the M4 commit and base check first;
  - (Major) `parse_diff` drops the blob OIDs (`details.rs` `Raw`, `ChangedFile`) → its own `ls-tree` parser keeps them;
  - (Major) a pathspec matches descendants, 1 120 101 bytes for a 4-byte file → `ls-tree` per side, 55 bytes for a 10 000-file folder (agent probe on Codex's repository);
  - (Major) line-ending counts cannot decide an EOL-only change, and Monaco picks the majority EOL → normalized-string comparison and LF models;
  - (Minor) `--batch-check` / `--batch` framing checks; one shared exit deadline; stdin write error kills and reaps; overlapping wrappers; tests for late loads and late diff events; precise timing, RSS and worker-count gates; narrower CSP wording.

- Codex approved the plan (chat-007 msg-005) with four Minor corrections, applied by agent: a mixed side alone does not mean an EOL change; the RSS process is found by a controlled launch, not by parent PID; a path absent from both trees is the error, an unchanged path gives equal sides; the stdin write-error test uses a forced failure.

- Task 1: stdin goes through a new `process::spawn_with_input(cmd, input)` (piped stdin, write, close; on a write error kill the group, reap, `Limited::Input` → `git_failed` "Cannot write the input of git …"), not through a new argument of `spawn_in_group`. Same behavior; the five existing `spawn_in_group` callers stay unchanged [code-trace+agent-check: `a_failed_stdin_write_kills_and_reaps_the_child`]. Agent.
- Task 1: the shared M4 steps are `details::Steps` (spawn under the request lock, `show`, `parents`, `is_boundary`, `check_commit`) plus `check_base`; the M4 `Reader` and the file-diff `Reader` both build one. All M4 tests pass unchanged except the fake Git's argument position (below) [code-trace+agent-check: `cargo test`]. Agent.
- Task 1 found a pre-existing M4 defect: `git show -s` still runs rename detection, so in a `blob:none` partial clone it needs blobs and fails with "could not fetch … from promisor remote" (exit 128) for a commit with rename candidates (fixture commit "change"). The shared `show` now passes `--no-renames` (the output format does not change). This fixes the M4 drawer in partial clones too. Test `the_commit_read_needs_no_blob_in_a_partial_clone`; positive control: without the flag it fails [code-trace+agent-check]. The M4 fake Git reads the format at `$7` now. Agent.
- Task 1: a path segment `.` or `..` is refused like an empty segment (no spawn), because Git never stores such entries [inferred]. Windows-1252 bytes 0x81, 0x8D, 0x8F, 0x90, 0x9D (not defined) map to the C1 control of the same value, as the WHATWG encoding table does [docs-trace]. A UTF-8 BOM followed by bytes that are not UTF-8 decodes the whole file as Windows-1252 [inferred]. Agent.
- Task 1: when `oldPath` is not given, the old side is read at `path` (a rename always sends `oldPath`) [code-trace: `a_rename_reads_the_old_side_from_the_old_path`]. Agent.
- Task 2: `slot.rs` holds `Request`, `Slot` (claim, close, `run`) and a `Shutdown` trait (`cancel_all`, `wait_until(deadline)`); `History`, `Details` and `FileDiffs` implement it, and `commands::shutdown` cancels all four slots first, then waits with one 1 s deadline (`slot::shutdown_all`). Tauri state holds `DetailsSlots { drawer, tab }`; the commands take `slot: "drawer" | "tab"`. The frontend `DetailsDeps` shape does not change: `historyMount.detailsDepsFor(slot)` binds the slot [code-trace+agent-check: `slot_tests.rs`, `historyMount.test.ts`]. Agent.
- Task 2: a held History resolve does not delay the exit wait (its `resolving` flag is set only while `rev-parse` runs), so the shared-deadline test uses a stub part that never becomes idle: all parts get `cancel_all` before any `wait_until`, a slow file diff ends `cancelled` within 300 ms, and the total is about 1 s [code-trace+agent-check: `all_parts_are_cancelled_first_and_share_one_deadline`]. Agent.
- Task 3: the "Open in tab" button sits in a footer row of the drawer with "or double-click a file", as the mock's drawer has it (`docs/mocks/index.html` ~639), not in the header [docs-trace]. Agent.
- Task 3: `src/app/Workspace.tsx` owns the stores' lifetime (`useHistoryStore`), the tab bar and both overlapping views; `HistoryView` now takes its stores as props. A commit opened without a file (row double-click, Enter, "Open in tab") selects the first file of the tree once the tab's details are there (`firstFileKey`, folders first, nothing collapsed) [code-trace+agent-check: `CommitView.test.tsx`]. Agent.
- Task 3 verification (measurement bundle, `dev-options`): `tab:0` on `tmp/m5a-probe/repo` shows the commit tab with 15 files and `dir/new.txt` selected 358 ms after the open (`tmp/m5a-t3/probe.png`); `tab:0:0:back` on `tmp/fixtures/history-50k` logs the table `scrollTop` 13 345 before and 13 345 after the switch back; no Git process after either run [code-trace+agent-check: `tmp/m5a-t3/*.log`]. The screenshot showed a vertical scrollbar in the tab bar (the active tab's 1 px bottom mark overflows `overflow-x-auto`); fixed with `overflow-y-hidden`. Agent.
- Task 3: the tab details store sends `close_details(tab)` only when it had a key, so opening a repository sends no extra close; closing the tab sends exactly one [code-trace+agent-check: `CommitView.test.tsx`]. `FileTree` scrolls the selected row into view (needed for ↑ / ↓ in Task 5). Esc in the filter field leaves it; the other commit-tab keys come in Task 5. Agent.
- Task 4: the packaged app's window was hidden for the whole session (the page reports `visibilityState` `hidden` and 0 animation frames in 1 s; the session is not locked and the display is awake), so WebKit paints nothing and Monaco renders no line there. The agent does not move windows on the user's desktop. So the render check ran on the built `dist` in headless WebKit 2370 and Chromium (Playwright 1.64.1) with the app's CSP as an HTTP header and a mocked Tauri IPC, through the same dev mode `tab:0:0` (`tmp/m5a-t4/webkit/check.cjs`) [code-trace+agent-check]:
  - new CSP, WebKit: 0 CSP violations; 39 view lines at 20 distinct tops, 8 token colors, 3 changes, `1 / 3` counter, folded regions ("26 hidden lines") (`tmp/m5a-t4/webkit-new.png`); Chromium: the same numbers;
  - positive control, M4 CSP, WebKit: 1 138 `csp:` lines (`style-src-elem`, `style-src-attr`), all lines at one top, one token color (`tmp/m5a-t4/webkit-old.png`);
  - `tab:0:0:close`: after the tab closes, `getModels()` 0, `getDiffEditors()` 0, live editor workers 0.
  Packaged app (measurement bundle, WKWebView, `tauri://`, hidden window) on `tmp/m5a-probe/repo` `tab:0:12` (`text.txt`): new CSP 0 `csp:` lines, the diff computed (2 changes), no Git process left; positive control (bundle built with the M4 CSP): 2 `csp: style-src-elem blocked inline` lines (Monaco's style elements; style attributes come only with a paint). A hidden page also throttles timers, so the `:close` step did not run there. The normal bundle (`npm run tauri build -- --bundles app`) builds (exit 0). The visual check in the real window stays with the User checks (the Wi-Fi-off check reads the diff) [code-trace+agent-check: `tmp/m5a-t4/pkg-*.log`]. Agent.
- Task 4: the hidden window also showed page scrollbars: Monaco's last layout (683 px) was taller than its host (642 px) because `automaticLayout` had no frame to re-measure. The editor host and its container now clip (`overflow-hidden`), so a stale layout never scrolls the page [code-trace+agent-check: dev log `page 1280x826 in 1265x785`]. Agent.
- Task 4: `dist` holds no remote load: the `http(s)://` strings are XML namespaces, license and issue links in comments, React error-doc and VS Code help links (14 distinct) [code-trace+agent-check: grep]. Agent.
- Task 4: Monaco features loaded: codicon, diff editor, clipboard, find, plus the Monarch tokenizers (`languages/definitions/register.all`, each a lazy chunk). JetBrains Mono is bundled through `@fontsource` (no new font). Bundle at Task 4: main `index` chunk 353.9 KB, `monacoSetup` chunk 3 005 KB (gzip 768 KB), `editor.worker` 341 KB, Monaco CSS 127 KB, codicon 155 KB; the Task 6 gate compares the main chunk with M4 [code-trace+agent-check: `npm run build`]. Agent.
- Task 4: `npm audit` reports `dompurify` advisories through `monaco-editor` (see ADR-004 Consequences); not fixed (the fix is a downgrade below the 0.56 entry points). Agent.
- Task 5 verification: the packaged window stays hidden (Task 4 entry), so the screenshots ran on the built `dist` in headless WebKit with the real details and file diffs of `tmp/m5a-probe/repo` HEAD, dumped by the Rust reader (`#[ignore]` test `dump_commit_diffs` → `tmp/m5a-t5/probe.json`, `partial.json`), through `tab:0:F` for all 15 files (`tmp/m5a-t5/f*.png`, `inline.png`, `partial.png`) [code-trace+agent-check]:
  - `dir/new.txt` R: "Renamed without changes", columns "Parent · b6e715e · dir/old.txt" / "Commit · f191809"; `crlf.txt`: "Only line endings changed: CRLF → LF"; `empty.txt` D: "Empty file deleted", "File deleted"; `latin1.txt`: "Shown as Windows-1252: …", `café crème` correct; `run.sh`: "Only the file mode changed: file → executable"; `utf16.txt`: "Decoded from UTF-16LE"; `ws.txt`: the trailing-whitespace change shows (1 change); `sub`: "Subproject commit <oid>" lines; `link`: target text; added files: "File did not exist";
  - `big.txt` (18 MB): "This file is too large to show (17.5 MB; limit 10 MB)"; `bin.dat`: "Binary file — not shown (7 B → 8 B)"; the partial clone: "The file content is not in this partial clone.";
  - inline mode (`text.txt`): two number columns and − / + marks, as the mock preset "Commit tab: inline"; side by side as "Commit tab: side by side" (column titles, counter, switch, folded "N hidden lines" rows).
  Agent.
- Task 5: a UTF-16 side with the same encoding on both sides gets the notice "Decoded from UTF-16LE" (the plan names UTF-16 notices but no text) [inferred]. The change counter starts at `1 / N` without a scroll (as the mock); ⌥↓ first goes to change 2. ⌥↑ / ⌥↓ are taken in the capture phase, so Monaco never sees them [code-trace+agent-check: `CommitView.test.tsx`]. `DiffArea` is keyed by the commit OID, so another commit gets a new editor. Agent.
- Task 6 measurements, 2026-12-08, M-series Mac under load (load average 7–8 from other sessions). The packaged window stays hidden (Task 4 entry: 0 animation frames, throttled timers), so the view gates ran in headless WebKit 2370 on the built `dist` with the fixture's real details and file diffs (dumped by `diff_fixture` with `DUMP_DIR`) and the measured Rust read time of each file added as the IPC delay (`tmp/m5a-t4/webkit/check.cjs`, `DATA_DIR`, `READ_MS`; logs in `tmp/m5a-t6/`) [code-trace+agent-check]:
  - **Rust** (`cargo test --release -- --ignored diff_fixture`, all checks included): small modified file median 76 ms of 20 runs (gate ≤ 100 ms: pass); 9.9 MB pair median 104 ms (≤ 300 ms: pass). Others: 1 MB 88 ms, 5 MB 91 ms, 11 MB (`too_large`, no `--batch`) 63 ms, 300 000 lines 71 ms, one 2 MB line 71 ms. A first run showed 170 ms: the test called the Git locator inside the timed loop; fixed in the test.
  - **First commit tab** (Monaco chunk load + first diff of the small file): 361 ms after the open, longest frame 141 ms (gates ≤ 1.5 s, ≤ 500 ms: pass).
  - **File switch** (selection → `onDidUpdateDiff`; these runs are also the first open, so they include the Monaco load and the editor creation): small 291 / 325 ms (≤ 300 ms: pass in one run, 25 ms over in the run after the fixes; a switch in an open tab has no Monaco load); 5 MB 985–1 012 ms (≤ 1.5 s: pass), longest frame 155 / 492 / 506 ms in 3 runs (one run 6 ms over the 500 ms gate); 9.9 MB 1 726–1 732 ms (≤ 3 s: pass), frames ≤ 172 ms; one 2 MB line 356 ms (pass); **300 000 lines 3 961–4 003 ms (≤ 3 s: miss)**, frames ≤ 195 ms.
  - **`diffs:0:100`** (1 000-file commit, 100 moves; headless timers make the 33 ms step about 47 ms): 0 `get_file_diff` calls during the moves, 1 after (≤ 5 and exactly 1: pass); frame p95 18.0 ms idle and 18.0 ms moving (≤ +2 ms: pass); after the mode closes the tab: models 0, diff editors 0, live editor workers 0 (pass). Same results in 3 runs after the batch 2 fixes, with no page error. The Git-process check needs the real app (the IPC is mocked); the Rust slot tests cover process cleanup.
  - **Memory** (`diffs:0:200:slow`, RSS of the headless WebKit WebContent process): the first runs (+116 / +74 MB) were invalid: the mode skipped every second file (Codex batch 2 finding 2) and the old diff view models were never disposed (finding 1). After both fixes, with all 200 files really read (the IPC log lists f0000 … in order): 10 → 200 loads +36 MB (225 → 262 MB; 371 MB at 150) and +15 MB (265 → 280 MB) (≤ 60 MB: pass in headless WebKit).
  - **Bundle**: main `index` chunk 361.9 KB against 333.2 KB at M4 (`2d4aa15`), +8.6 % (gate ±5 %: **miss**). The source map shows no Monaco module in it except our 1.4 KB loader `src/diff/monaco.ts`; the growth is M5a's own UI code (commit view, tabs, diff store, notices, dev modes: 49 KB of source). Monaco chunk 3 005 KB (gzip 768 KB), worker 341 KB, CSS 127 KB, codicon 155 KB.
- **Packaged-app checks, 2026-12-08 (after the user's "run yourself what you can do").** Started from the terminal the window stays hidden; `open` on the running bundle brings it to the front, and then WebKit paints (61 frames in 1 s, `visible`). Script `tmp/m5a-pkg/run-front.sh` (launch, `open`, wait for the log line, screenshot, Git processes, quit); `open -n --stderr …` fails with LaunchServices error -10810, so the log still comes from the directly started process. Measurement bundle with `dev-options`; logs and screenshots in `tmp/m5a-pkg/` [code-trace+agent-check]:
  - **Task 4 step 3:** `tab:0:12` on the probe repo: 0 `csp:` lines, 9 view lines at 5 tops, the diff and its backgrounds drawn (`tab-0-12.png`); a TypeScript change (`tmp/fixtures/diff-8m`, `code.ts`): 7 token colors (`code.png`); `tab:0:12:close`: models 0, diff editors 0, workers 0; no Git process.
  - **Task 5:** all 15 probe files in the packaged app (`probe/f*.png`, `probe/montage.png`): the same notices, states, column titles and counters as in the headless check.
  - **First commit tab** (small file): 631 ms (row 2) and 410–454 ms (row 1), longest frame ≤ 161 ms: pass.
  - **File switch** (these are also the first open, Monaco load included): small 296 ms (pass, at the limit); 1 MB 492 ms; 5 MB 1 110–1 116 ms, frames ≤ 285 ms (pass); **9.9 MB 1 961–2 027 ms (time passes) with a longest frame of 526–535 ms (miss)**; one 2 MB line 446 ms (pass); **300 000 lines 3 619 ms (miss)**, frames ≤ 168 ms.
  - **`MAX_SIDE_BYTES` lowered to 8 MiB** by the plan's rule for a 9.9 MB miss: an 8 388 635-byte pair passed 3 of 3 runs (longest frame 424–430 ms, about 1.6–1.7 s), a 9 MiB pair missed 1 of 3 (456 / 487 / 512 ms). The 9.9 MB file is now `too_large` ("limit 8 MB").
  - **`diffs:0:100`** (2 runs): 0 `get_file_diff` calls during the moves, 1 after; frame p95 17–18 ms idle, 18–19 ms moving (≤ +2 ms: pass); no Git process 1 s later; models, diff editors and workers 0 after the close (pass). The 33 ms timer runs at about 45 ms.
  - **Memory** (`diffs:0:200:slow`, the one `com.apple.WebKit.WebContent` process that appeared after the launch and was gone after the quit): 10 → 200 loads +157 MB (205 → 362 MB) and +121 MB (226 → 347 MB) in a 400-load run (**miss**, gate ≤ 60 MB). The 400-load run: 226, 320, 366, 435, 347, 371, 359, 381, 396 MB at 10, 50 … 400 loads; after a collection near 150 loads it rises about 50 MB over the next 200 loads. Monaco holds 0 models after the close.
- The user accepted the two gate misses (2026-12-08, "yes"): the 300 000-line file (3.6 s against 3 s) goes to M5b editor limits, and the main chunk +8.6 % (own UI code) is accepted. User.
- User checks passed (2026-12-08, "i checked. all ok"); M5a closed, plan moved to `completed/`. User.
- The user accepted the memory gate miss (2026-12-08, "ok"): M5a may close with +121–157 MB over 190 file loads; a heap check (Web Inspector snapshots) is planned for M5b. User.
- The user reported during the user checks: "⌥↑ / ⌥↓ does not work or I do not understand how to use", and asked for Page Up / Page Down in the commit list; both filed in the backlog at the user's request (`docs/backlog/commit-tab-option-arrows-change-navigation-unclear.md`, `docs/backlog/commit-list-page-up-page-down.md`). User.
- Task 6 decisions on the misses (agent, awaiting user confirmation): (1) 300 000 short lines take about 4 s to diff while the main thread stays responsive (frames ≤ 195 ms) and the text shows at once; the decorations and the counter come when the worker ends. `MAX_SIDE_BYTES` does not help (the file is 2 MB); a line-count or time limit goes to M5b "editor limits". (`MAX_SIDE_BYTES` is 8 MiB after the packaged 9.9 MB frame miss, entry above.) (2) The view gates are now measured in the packaged app (entry above). The 9.9 MB frame miss is fixed by the 8 MiB cap. (4) Memory: the packaged app grows 121–157 MB from 10 to 200 loads (gate 60 MB) and still about 50 MB over loads 200–400. No leak was found in our code (Monaco models, view models, editors and workers are 0 after the close), but a slow growth in WebKit or Monaco is not ruled out. It goes to M5b with a Web Inspector heap snapshot comparison; the user decides whether M5a may close with it. (3) The bundle gate meant "Monaco stays out of the main chunk"; that holds, so the +8.6 % of own code is accepted.
- Codex review of batch 1 (chat-008 msg-004), all accepted by agent after checking the code [code-trace+agent-check]; fixed in a `fix:` commit:
  - (Major) Enter at window level took the action from a focused button (Refresh, Copy hash, parent links, menus) → Enter opens the commit tab only when the target is not a control (`button`, `a[href]`, `summary`, `[role=button|menuitem|tab|option]`);
  - (Minor) the commit tab's sidebar did not show the `renames_skipped` and `lines_unavailable` notes → the drawer's two notices are shown there too;
  - (Minor) the diff mode was reset on every repository open → `tabsSession` keeps it for the app session (disk in M6).
  - Codex confirmed the `--no-renames` fix, `spawn_with_input` and the shared exit deadline by its own probes.
  - Codex approved batch 1 at `abb7099` (chat-008 msg-006).
- Codex review of batch 2 (chat-008 msg-009, msg-010), all accepted by agent after checking them [code-trace+agent-check]:
  - (Major) a raw model pair given to `setModel` makes a diff view model with a widget-owned reference that is never disposed (`diffEditorWidget.js:356–391`), so old diff computations and observers stayed alive; this was also the cause of Monaco's unhandled "no diff result available". `DiffViewer` now makes the view model with `createViewModel`, owns it, and disposes it before its text models (Codex's patch; my first try, disposing the models one task later, did not stop the view model and is replaced);
  - (Major) the `diffs:…:slow` mode waited on the previous file's key and skipped every second file → it waits for the selected file's own diff key and stops on a timeout; memory measured again;
  - (Major) packaged checks were checked off although they ran only headless → Task 4 step 3, Task 5 and Task 6 step 2 are open again, with the headless results kept as supplementary evidence;
  - (Minor) replacing the commit did not stop a pending file read while the new commit had no file yet → the diff store is cleared then;
  - (Minor) encoding notices were skipped for added, deleted and unchanged files → they are collected separately from the content notices.
  - Codex approved the batch 2 code at `16d9893` (chat-008 msg-012); the packaged checks stay open.
- Codex approved `f2295d7` (8 MiB cap) in chat-008 msg-015 with two documentation follow-ups (the 10 MiB text in the design, the partial clone in Task 5's packaged evidence), applied by agent [docs-trace; code-trace+agent-check: `tmp/m5a-pkg/partial.log`].

## Deferred

- To M5b:
  - more commit tabs, deduplication, ⌘W, ⌘1…9;
  - the merge parent selector;
  - editor limits and a maximum tab count (M5a has only `MAX_SIDE_BYTES`);
  - per-tab saved file, parent and scroll.
- To M6: saved diff mode, sidebar width and collapsed folders.
- Image preview for binary files; LFS content (needs a fetch or `git lfs`, against ADR-002).
- A "hide whitespace" switch (roadmap Open question 7, "later").
- A diff cache (each file read is about 5 Git processes, 65–75 ms).
- `.gitattributes` `diff=` drivers and `working-tree-encoding` (the view does not read attributes).
- An added file shows one empty red line on the "File did not exist" side (a Monaco model always has one line); a deleted file shows one empty line on the other side. Cosmetic; M5b can hide the empty side [code-trace+agent-check: `tmp/m5a-pkg/probe/montage.png`].
- Memory growth over many file loads (Decisions, Task 6): a heap snapshot comparison in Web Inspector (M5b).
- `locate.rs` test `git_with_a_background_child_holding_stdout_is_found_in_time` failed once in a full `cargo test` under load (2.76 s against its 2 s limit; 0.22 s alone) in Codex's batch 1 run. A pre-existing timing test, not changed by M5a; it waits for a decision on a wider limit (Codex msg-004) [code-trace+agent-check: Codex].

## Open questions

All six decided by the user (2026-12-08): the recommended answers.

1. Monaco needs `'unsafe-inline'` for style elements and style attributes. Change the style CSP, or use another editor? — recommended: keep Monaco and add `style-src-elem 'self' 'unsafe-inline'; style-src-attr 'unsafe-inline'` (scripts, connections and fonts stay strict), recorded as ADR-004. Without it, the lines all sit at top 0 and have no colors, and no Monaco option avoids it [code-trace+agent-check: CSP variants in WebKit and Chromium]. Alternative: CodeMirror 6 with `@codemirror/merge`, which may keep the strict CSP but needs new research and changes roadmap Open question 5 [docs-trace].
2. How much tab structure in M5a? — recommended: History plus at most one commit tab; opening another commit replaces it; ✕ closes it. M5b adds more tabs and their shortcuts. Both views stay mounted, so the history keeps its state now [inferred; roadmap M5b].
3. File text that is not valid UTF-8 (and has no BOM) — recommended: decode as Windows-1252 and show a notice, because Latin-1 and Windows-1252 are the common legacy encodings, and every byte decodes [inferred]. Alternative: UTF-8 with U+FFFD for bad bytes.
4. Unchanged regions — recommended: fold them (`hideUnchangedRegions`, 3 context lines), as the mock's "N unchanged lines" rows; a click opens them [docs-trace: mock `hunkRow`]. Alternative: always show the whole file.
5. Size limit per side (8 MiB after the Task 6 measurement) — recommended: 10 MiB, then "too large". WebKit computed a 20 MB diff in 1.8 s with a 122 ms longest gap, and tokenization stops at 20 MB. Task 6 lowers it if its gate fails, and M5b sets the final editor limits [code-trace+agent-check: probe].
6. UTF-16 with BOM, and files marked `binary` / `-diff` in `.gitattributes` — recommended: decide by content. UTF-16 with a BOM shows as text with a notice (Git shows "binary"). An attribute does not hide text that has no NUL [inferred].
