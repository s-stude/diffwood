# Plan: M4 — Commit details drawer

Status: done — plan approved by Codex (chat-005 msg-007) and the user; all six tasks implemented; Codex approved both review batches (chat-006 msg-006, msg-010); user checks passed and the step-gate exception accepted by the user. Updated: 2026-12-08.

Part of [roadmap](../roadmap.md), phase 2 (Browse history). Mock: `docs/mocks/index.html` (`drawerHtml()`, `fileTreeHtml()`, `filesFor()`, the `narrow` layout in `historyMainHtml()`, the keydown handler, the panel resize), preset "History". Git access: [ADR-002](../../adr/002-git-cli-backend.md). Branch: `m4-details` (made from `m3-graph`; M1–M3 are not merged into `master` yet).

## Validation Commands

- `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`
- in `src-tauri/`: `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test`
- `cargo test --release -- --ignored details_huge --nocapture` (in `src-tauri/`) — builds the huge-commit fixture `tmp/fixtures/details-huge` once (Task 6)
- `npm run tauri dev` — run the app and check by hand

Every task runs all the commands that apply at that point. A command passes only on **exit code 0** (`echo $?`), never on a count in its output.

## Goal

From roadmap M4: a **comparison base** shared with M5 ("a normal commit vs its parent; a merge vs the selected parent (first parent by default); a root commit vs the empty tree. Every request whose result depends on it takes the parent"); Rust `get_commit_details(oid, parent)` with "full message, author, date, parents, changed files: status (A, M, D, R, T), old and new path, old and new mode (symlink, submodule, file), line counts (`null` for binary, not 0). A commit with no changed files is valid"; diff commands with `--no-ext-diff --no-textconv`; a right drawer that opens on click and closes with ✕ or Esc, with resize, copy hash, a changed files tree and parent links; ↑ ↓ in the commit list. "Done when: I can step through commits with the keyboard and see the files of each one, including merges, root commits and renames."

## Keep

- Read-only rule (ADR-002). M4 adds two read-only Git commands, named in Design: `git show -s` (commit metadata) and `git diff-tree` (changed files). For a commit without parents it also runs the M3 `rev-parse --git-path shallow` and reads the shallow file. No other new Git command.
- History session contract, intents, generations, limits, page size 500 (M2); `CommitList`, the graph and the table rules (M3).
- Commit table: 28 px rows, TanStack Virtual, overscan 20, load-more 100 rows ahead, memo rows, width from the scroller's `clientWidth`.
- Strict CSP: styles only through React (CSSOM) and SVG presentation attributes; no `data:` URLs.

## Remove / Add

- Rust add: `src-tauri/src/git/details.rs` (+ `details_tests.rs`): `get_commit_details`, the `-z` parser, the request slot; commands `get_commit_details` and `close_details` in `commands.rs`; `#[ignore]` test `details_huge`.
- Rust change: `error.rs` — codes `commit_not_found`, `cancelled`; `history.rs` — `read_shallow` (and what it needs) is shared with `details.rs`, no change in behavior.
- Frontend add: `src/services/compare.ts` (`comparisonBase`), `src/app/details.ts` (details store), `src/services/fileTree.ts` (rows of the changed files tree), `src/views/history/CommitDrawer.tsx`, `src/views/history/FileTree.tsx`, `src/views/history/useHistoryKeys.ts`.
- Frontend change: `types.ts` (`CommitDetails`, `ChangedFile`, two error codes), `git.ts` (`getCommitDetails`, `closeDetails`), `intents.ts` (`claim()` also sends `close_details(epoch, 0)`), `history.ts` (selection, drawer state, parent search), `commitList.ts` (`indexOf` scan), `CommitTable.tsx` (selected row, click, scroll to the selection), `columns.ts` (a step that hides Refs), `HistoryView.tsx` (drawer), `devAutoScroll.ts` (step mode).
- Remove: nothing.

## Design

### Research before the plan (agent, Git 2.50.1, M-series Mac)

Probe repositories in `tmp/m4-probe/` (`build.sh` builds `repo`: root with two-line message, a commit with M / A / D / inexact R / binary / mode change / file → symlink, odd names, a submodule, an empty commit, a merge, an octopus, a second root merged with `--allow-unrelated-histories`, a Latin-1 commit message; `gen_huge.py` builds `huge`).

**Changed files in one call.** `git diff-tree -r -z -M --raw --numstat <base> <oid>` prints all raw records first, then the numstat records in the same order, one per raw record [code-trace+agent-check]:

```
:100644 100644 <old> <new> R095\0src/a.txt\0src/b.txt\0     (raw: modes, blob OIDs, status + score, 1 or 2 paths)
:100644 120000 <old> <new> T\0target.txt\0
1\t0\t\0src/a.txt\0src/b.txt\0                              (numstat of a rename: empty path, then old and new)
-\t-\tbin.dat\0                                             (binary)
0\t0\trun.sh\0                                              (mode change only)
```

- With `-z` the paths are raw bytes: no quoting (`core.quotePath` does not apply), spaces, tabs, quotes, newlines and `é` arrive as they are; a non-UTF-8 name (`lat\xe9.txt`, made with `update-index --cacheinfo`, because APFS refuses such a file name) arrives as its bytes [code-trace+agent-check].
- Raw headers start with `:`; numstat records start with a digit or `-`. The parser reads records in order and takes 2 paths after an `R` or `C` header, 1 otherwise, so a path that starts with `:` is never taken for a header [inferred from the format].
- Mode change only → status `M`, numstat `0 0`; file → symlink → `T`, numstat counts the link text; a submodule (`160000`) → numstat counts the "Subproject commit" line (`1 0`) [code-trace+agent-check].
- Root commit: `diff-tree --root --no-commit-id <oid>` (without `--no-commit-id` the OID is printed first) [code-trace+agent-check]. This needs no empty-tree OID, so SHA-256 repositories work the same [inferred].
- Merge vs any parent: the two-tree form `diff-tree <parent> <oid>` (checked with the third parent of an octopus) [code-trace+agent-check].
- `diff-tree` is plumbing: in a probe with `diff.<x>.textconv` and `diff.external` set to a script that writes a marker file, `git show <oid>` wrote the marker (positive control), `diff-tree --raw --numstat` did not, with or without the flags. The flags stay (roadmap, ADR-002) [code-trace+agent-check: `tmp/m4-probe/tc`].
- `diff.renameLimit` from the user's config applies (default 1000). Above it Git still exits 0, prints `warning: exhaustive rename detection was skipped due to too many files.` and shows the files as D + A; exact renames are still found (5 000 exact renames in one commit were all `R100`) [code-trace+agent-check: `tmp/m4-probe/huge`].

**Partial clone** (`--filter=blob:none`, no blobs, `GIT_NO_LAZY_FETCH=1`): `diff-tree -M --raw` and any `--numstat` fail with exit 128, `warning: lazy fetching disabled; some objects may not be available` and `fatal: could not fetch <oid> from promisor remote`, because inexact renames and line counts read blobs. `--raw -M100%` works (exit 0) and still finds the 5 000 exact renames [code-trace+agent-check: `tmp/m4-probe/partial`, `hpart`].

**Shallow boundary.** In a `--depth 3` clone, `git show -s --format=%P <boundary>` prints no parents (the M3 finding), `diff-tree --root` on it lists all 18 files as added, and `diff-tree <real parent> <boundary>` fails with `fatal: bad object` [code-trace+agent-check: `tmp/m4-probe/shallow`]. So a boundary is not a root, and its changes are not known.

**Metadata.** `git show -s --no-show-signature --no-notes --encoding=UTF-8 --format=%H%x00%P%x00%aN%x00%aE%x00%at%x00%cN%x00%cE%x00%ct%x00%B --end-of-options <oid>^{commit} --`. A Latin-1 commit message arrives as UTF-8; with `-c i18n.logOutputEncoding=ISO-8859-1` and without `--encoding=UTF-8` it arrives as Latin-1 bytes, so `--encoding=UTF-8` is required [code-trace+agent-check]. `%aN` / `%aE` use `.mailmap`, as the list's `%aN` does. A missing OID → exit 128 `fatal: bad object …` or `unknown revision`; a tree OID with `^{commit}` → `expected commit type` [code-trace+agent-check].

**Speed and size.** Release `git` on `tmp/m4-probe/huge` [code-trace+agent-check: `time_diff.sh`]:

| Commit | `--raw` | `--raw --numstat` | Output |
| --- | --- | --- | --- |
| 100 000 files added (root) | 0.11 s | 0.26 s | 13.7 MB |
| 100 000 files changed | 0.11 s | 0.36 s | 13.7 MB |
| 5 000 exact renames | — | — | 0.9 MB |
| 2 000 inexact renames (limit 1000: skipped) | 0.04 s | 0.03 s | 0.56 MB |

On a 35 751-commit local clone (read only, `GIT_OPTIONAL_LOCKS=0`): `show -s` 14–17 ms, `diff-tree` of a normal commit 22–35 ms, of a 671-file commit 132 ms [code-trace+agent-check]. So Git is fast; the cost of a huge commit is the payload (about 110 B of JSON per file → ~11 MB for 100 000 files) and the tree in the WebView [inferred], measured in Task 6.

### Comparison base (shared with M5)

`comparisonBase(parents, index = 0): string | null` in `src/services/compare.ts`: `parents[index]`; `null` only when `parents` is empty; an index out of range throws. The drawer uses index 0 (first parent). M5a/M5b use the same function; the M5b parent selector changes the index. Every request whose result depends on the base takes `parent` [docs-trace: roadmap M4].

Rust checks the base against the parents that `show -s` printed: `parent` must be one of them, or `null` when there are none; else `git_failed` "The comparison base is not a parent of this commit." (a frontend bug, never a user state). The result echoes the base used.

### Rust command

```rust
#[tauri::command]
pub async fn get_commit_details(epoch: u64, seq: u64, root: String, oid: String, parent: Option<String>) -> AppResult<CommitDetails>
```

```ts
export type FileKind = "file" | "exec" | "symlink" | "submodule";
export type FileStatus = "A" | "M" | "D" | "R" | "C" | "T";
export type ChangedFile = {
  status: FileStatus;
  path: string;            // new path (old path for D)
  oldPath?: string;        // R and C only
  similarity?: number;     // R and C only, 0–100
  oldKind?: FileKind;      // absent for A
  newKind?: FileKind;      // absent for D
  additions: number | null; // null: binary, submodule, or line counts not available
  deletions: number | null;
  binary?: true;           // numstat printed "-" (not set when counts are not available)
  pathBytes?: string;      // hex of the raw path bytes, only when the path is not UTF-8
  oldPathBytes?: string;   // the same for oldPath
};
export type Person = { name: string; email: string; time: number };
export type CommitDetails = {
  oid: string;
  parents: string[];
  author: Person;
  committer: Person;
  message: string;          // full message, trailing newlines removed
  base: string | null;      // the parent used; null = empty tree (root)
  boundary?: true;          // shallow boundary: the parent is not in the clone, files are not known
  files: ChangedFile[];     // in Git's order (by path); empty for an empty commit or a boundary
  totalFiles: number;       // = files.length unless the Task 6 cap applies
  additions: number | null; // sum over files with counts; null with lines_unavailable
  deletions: number | null;
  notes: ("renames_skipped" | "lines_unavailable")[];
};
```

Steps in `details.rs` (each Git call through `git.command` + `spawn_in_group` + `collect_limited` with the request's cancel flag):

1. Check `oid` (and `parent`) are 40 or 64 hex characters, else `git_failed` without a spawn.
2. Metadata: the `show -s` command above; deadline 10 s, 4 MiB. Exit ≠ 0 with `bad object`, `unknown revision` or `expected commit type` in stderr → `commit_not_found` ("This commit is not in the repository. Refresh."); other exit ≠ 0 → `git_failed` with stderr. Fields split on the first 8 NULs; `%B` is the rest, trailing `\n` removed. Bad field → `git_failed` (unknown format).
3. Base check (above).
4. No parents: `rev-parse --git-path shallow` (M3 parser) and `read_shallow` (snapshot with its identity, M3), then `show -s --format=%P` once more, then the identity check again (Codex msg-003). Parents now printed, or a changed identity → `history_changed` ("The repository changed while … Retry."), so a deepen during the request cannot turn a boundary into a false root. Else: the OID is listed → `boundary: true`, `files: []`, no diff; not listed → a root: diff with `--root --no-commit-id`.
5. Diff: `git diff-tree -r -z -M --raw --numstat --no-ext-diff --no-textconv --end-of-options <base> <oid> --` (root: `--root --no-commit-id --end-of-options <oid> --`); deadline 20 s, 64 MiB (above → `output_too_large` "This commit changes too many files to show.").
6. Exit 128 with `promisor remote` or `lazy fetching disabled` in stderr → once more with `-M100% --raw` (no `--numstat`): all counts `null` (no `binary`), totals `null`, note `lines_unavailable`, renames only exact. If the fallback fails too → `git_failed` with its stderr. Other exit ≠ 0 → `git_failed`.
7. stderr has `rename detection was skipped` → note `renames_skipped`.
8. Parse: modes `100644`/`100664` → `file`, `100755` → `exec`, `120000` → `symlink`, `160000` → `submodule`, `000000` → absent; another mode, a status `U`/`X`/unknown, a count of numstat records different from raw records, or a numstat path whose **bytes** differ from its raw path → `git_failed` (unknown format). Counts `-` → `null` + `binary`; a side that is a submodule → `null`. Paths: `String::from_utf8`; a path that is not UTF-8 → `path` lossy (U+FFFD) for display and `pathBytes` (hex) for identity.

**Path identity** (Codex msg-003, finding 4). Three different names `lat\xe9.txt`, `lat\xff.txt` and UTF-8 `lat\xef\xbf\xbd.txt` all decode to `lat�.txt` [code-trace+agent-check: Codex `tmp/m4-review/path-collision`]. So display text never identifies a file or a folder. The frontend key of a path segment is `u:<text>` for a UTF-8 segment and `x:<hex>` for a segment that is not (bytes from `pathBytes`, split on `/` = 0x2F, decoded with a fatal `TextDecoder`); file and folder keys are joined segment keys. Folders and files are separate nodes, so `D a` and `A a/b` in one commit show both (as `refsTree`). M5a sends `pathBytes` back to read the diff.

**Request order and cancel** (Codex msg-003, finding 1). One slot per app (`Details` in Tauri state), modeled on the history slot:

- `claim(id)`: an id `(epoch, seq)` older than or equal to the newest id seen → `cancelled`, no spawn. Else the id becomes the newest, and the current request (if any) is cancelled: its flag is set and its process group is killed at once (`kill_group`), under the slot lock.
- `close_details(epoch, seq)`: the same claim without new work. The frontend calls it on `clear()` (drawer closed, branch change), on `dispose()` (repository closed), and `intents.claim()` calls `close_details(epoch, 0)` next to `close_history(epoch, 0)`, so the work of a reloaded page stops.
- Each spawn happens under the slot lock and only while the request still owns the slot (newest id, not cancelled); the lock also stores its process group, so a cancel after the spawn kills it at once (as `History::resolve`). After `collect_limited` returns, and before the result is returned, the request checks ownership again → `cancelled`. So a request never spawns its diff after a cancel, and a cancelled result is never returned.
- Overlap: a new request can spawn while the old, killed group is still being reaped, so the claim is "at most one group that is not killed", not "one process" [inferred]. The old call returns within the 5 ms poll of `collect_limited` plus the reap.
- Shutdown (`RunEvent::Exit`, next to `History::shutdown`): no new claims, the current group is killed, and the wait covers the current request and retired ones still being reaped, at most 1 s in total.
- The details slot has its own newest id; the history slot does not see details ids; both stay monotonic because the ids come from one counter [code-trace: `history.rs` `claim`, `intents.ts`].

**Huge commits** (only if the Task 6 gate fails). The cap applies in Rust before serialization: the parser counts all records and the totals, and keeps the first N files; `totalFiles` gives the real count; the drawer says "Showing N of M files". So the cap also cuts IPC and JSON parse time.

### Selection (history store)

- `selection: { commit: Commit; index: number } | null` — the list's `Commit` object is kept, so the drawer header and the comparison base render also while the row is not in the loaded list (after a refresh) [Codex msg-003, finding 3]. `drawer: boolean`, `drawerWidth: number` (320), `fileFolders: Set<string>` (collapsed folders of the drawer tree), `finding: boolean`, `findFailed: string | null`.
- `selectAt(index)`: the commit at `index` (loaded rows only) becomes the selection, `drawer = true` (mock `selCommit`).
- `move(delta)`: the row of the selection (`index` if `commitAt(index).oid` still matches, else `list.indexOf(oid)`, a linear scan of loaded rows, ~1 ms at 51 000 [inferred]), then ± 1, clamped to the loaded rows (no wrap); opens the drawer. No selection, **or a selection whose row is not loaded** (after a refresh it can be on a later page or gone after a force-push) → the first row the table shows (`firstVisible`, which the table reports; row 0 after the refresh scroll reset). So ↑ ↓ always work without the mouse (Codex msg-003, finding 3). At the last loaded row nothing moves; the table's load-ahead loads the next page as the row is scrolled into view.
- `loadMore()` returns the promise of the page in flight when there is one, so a caller waits for a real page, not for a no-op (today `fetchPage` returns at once while a page loads: `history.ts:119`, Codex checked it) [code-trace+agent-check].
- `selectOid(oid)` (parent link): the row if loaded; else `finding = true` and a loop. When the store has a live session whose first page is published (`session === commitsSession`, not retired): `await loadMore()` (the shared promise), then look again. Otherwise (a refresh or retry waits for `startHistory` or its first page; `loadMore()` is a no-op there: `history.ts:249–252`, Codex msg-005 checked it [code-trace+agent-check]) the loop never calls `loadMore`; it awaits the next store change of `session`, `commitsSession`, `count`, `done` or `error` (a `subscribe` promise), so timers and IPC results run, and it continues on the new list. It stops at the row (selected), at `done` without the row or a page error (`findFailed`: the drawer says "This parent is not in the loaded history. Refresh." — possible after a refresh changed the history), and on a newer selection, branch change, refresh, retry or dispose (generation; no message). It never starts a second page request [inferred; tested]. A parent of a listed commit is in the same history, so normally the loop ends at the row; a shallow boundary has no parent link.
- `closeDrawer()`: `drawer = false`, the selection and its highlight stay (mock). A click or ↑ ↓ opens it again.
- `select(rev)` (another branch) and the "branch no longer exists" path clear the selection and close the drawer (mock `selBranch`). `refresh()` and `retry()` keep the selection and the drawer: commit objects do not change, so the details stay valid; the highlight follows the OID when the row appears in the new list [inferred].
- `CommitList.indexOf(oid, hint)`: checks `hint` first, then scans; no OID map (memory, M3 Deferred).
- Row highlight compares `c.oid === selection.commit.oid`, so it appears when the row loads.

### Details store (`src/app/details.ts`)

`createDetailsStore(root, deps)` next to the history store (same lifetime, `dispose()`): state `{ key: { oid, base } | null, details, error, loading }`, actions `show(oid, base)`, `retry()`, `clear()`. `clear()` (drawer closed, selection cleared) and `dispose()` send `close_details` with a new intent, so a slow read stops (Design → Request order and cancel). A `show` with a different key while a read is **active** (sent, no answer yet) sends one `close_details` at once, before the 50 ms delay, so a held arrow key stops the old Git process (Codex msg-005, finding 1). More key changes send no more closes while no read is active. The delayed read takes its intent after that close, so it is newer and a late close cannot cancel it.

- `show` sets the key and `loading` at once, and starts the IPC call 50 ms later if the key did not change (a held arrow key repeats every ~33 ms, so only the commit where the key stops is read [inferred]). Each `show` takes a new generation and a new intent; a result or error writes only if its generation is still the newest; `cancelled` is dropped silently.
- No cache in M4 (Deferred): a Git read is ~20–50 ms.

### Drawer (`CommitDrawer.tsx`)

Layout from `drawerHtml()`; width `drawerWidth`, clamped to 260–560 px and to the main area minus 340 px (but not below 260). From top:

- Header "Commit details" and ✕ (title "Close (Esc)").
- Subject (from the list row at once), then the body from `message` (`whitespace-pre-wrap`, selectable; the body starts after the first blank line, where a line of only ASCII whitespace, also `\r`, is blank, as Git splits `%s` / `%b`). The message scrolls on its own at `30vh`; message and metadata scroll together in at most 50 % of the drawer; the notices can shrink and scroll; the files pane keeps at least 72 px (batch 2 review), so nothing above can hide the files.
- Rows: Hash (first 20 characters + copy button: `navigator.clipboard.writeText`, the icon becomes a check and "Copied" for 1.4 s); Author name `<email>`; Date (`fullDate`, local time, as the table); Committer and its date only when name, email or time differ from the author; Refs (`RefBadges`, only when the commit has labels, so the labels stay visible when the Refs column is hidden); Parents: short hashes as links (`selectOid`), "none" for a root, "not available (shallow clone)" for a boundary.
- "Changed files (N)" with `+additions −deletions`; no totals when they are `null`.
- Notices: merge "Compared with first parent `abc1234`. Other parents: in the commit tab (later)." (mock text, adapted until M5b); `renames_skipped` "Rename detection was skipped: too many files (diff.renameLimit)."; `lines_unavailable` "Line counts are not shown and only exact renames are found: file contents are not in this partial clone."; `findFailed`; boundary "The parent commit is not in this shallow clone, so the changes are not known."
- The files tree (below), or "No changed files" for an empty commit, a delayed "Loading…" (after 150 ms, so a fast read does not flash), or the error with Retry.
- No "Open in tab" button and no file double-click yet (M5a).

### Changed files tree (`fileTree.ts`, `FileTree.tsx`)

- `buildFileRows(files, collapsed)` → flat rows: folders first, then files, both by name (as `refsTree`); a chain of folders with one child folder and no files is one row (`src/views/history`), because the drawer is narrow [inferred]; folder and file keys are the segment keys of Design → Path identity, never the display text.
- File row (24 px, mock `fileTreeHtml`): status letter (A green, M amber, D red, R/C blue, T gray), name (D struck through), then `+a −d`, `bin` (`binary`), `sub` (a submodule side), or nothing when counts are not available (`lines_unavailable`); a small icon for symlink / exec mode change; title: status name, full path, "from <old path>" for R/C, old → new kind for T and mode changes, "(name is not UTF-8)" when `pathBytes` is set.
- A click selects the file row (highlight only in M4). Folders collapse by click; the set lives in the history store, so a folder stays collapsed while I step through commits (mock).
- Rows render through TanStack Virtual in the drawer's scroller (a 100 000-file commit is 100 000+ rows).

### Keyboard (`useHistoryKeys.ts`)

A `keydown` listener on `window` while the history view shows. It ignores events with Meta, Ctrl or Alt (⌘ keys stay in `shortcuts.ts`; ⌥↑ ⌥↓ are for M5), events already handled, and events from editable targets (`input`, `textarea`, `select`, content-editable). `ArrowDown` / `ArrowUp` → `preventDefault` (the scroller must not also scroll) and `move(±1)`; `Escape` → `closeDrawer()` when the drawer is open. In an input, Esc blurs it (mock).

The table scrolls the selected row into view with `virtualizer.scrollToIndex(index, { align: "auto" })` and `scrollPaddingStart: 28`, so the sticky header does not cover the row [docs-trace: TanStack Virtual options]. Rows get `aria-selected` and the `bg-sel` color; the row memo gets a `selected` prop, so a move re-renders two rows.

### Table width with the drawer

The table shrinks by the drawer width (flex), and `columnsFor` already uses the scroller's width. At the 900 px window minimum: 900 − 240 (sidebar) − 320 (drawer) = 340 px. The M3 steps end at Refs 120 px, which needs 240 + 112 + 120 + 72 = 544 px [inferred: arithmetic]. New fifth step: Refs hidden (the drawer shows the selected commit's labels). Below that, Message takes what is left with the cap at 4 lanes: at 340 px, Message = 340 − 112 − 72 = 156 px, no horizontal scroll in the fit mode. Author and Hash hide by the same width rule as in M3 (the mock hides both when the drawer opens; at these widths the rule does that already).

### Resize

A 4 px handle on the drawer's left edge (mock). Pointer down → `setPointerCapture`; move → `drawerWidth = clamp(start − dx)`; up → release. The width lives in the history store for the session; saving it is M6.

### Measurements (Task 6)

- `details_huge` (`#[ignore]`, `fast-import`) builds `tmp/fixtures/details-huge`: the `gen_huge.py` history (100 000 files added; all changed; 5 000 exact renames; 2 000 inexact renames; one small commit).
- In the dev app on that fixture: time from the selection to the drawer's file rows, and the longest frame gap (rAF timestamps) while it loads. Gate: ≤ 2 s and no frame gap > 500 ms for the 100 000-file commit. A miss → a file cap (first N files + the total) is added in Task 6 and recorded.
- `GITVIEW_AUTOSCROLL=step` (dev option): after the first page, move the selection 300 times at 33 ms, then wait 1 s; log the frame times (as the M3 sweep, with an idle reference) and the number of `get_commit_details` calls started, finished and cancelled. Gate: frame times as the M3 criterion (p95 not above the idle p95, < 1 % of frames over 25 ms, max ≤ 50 ms); at most 5 calls started during the 300 steps (the 50 ms delay is longer than the 33 ms step, so only a late frame lets one start [inferred]) and exactly 1 after the last step; the drawer ends on the last commit; no `git` details process left 1 s later.
- A gate is checked only after the numbers are in Decisions; a miss is fixed (for the huge commit: the Rust cap of Design → Huge commits) or recorded as a decision before the step is checked.

## Tasks

One task = one commit; each commit keeps the app working and the checks green. Review batches (option B): Tasks 1–3, then Tasks 4–6.

### [x] Task 1: `get_commit_details` in Rust

#### Steps:

1. [x] `details.rs`: OID checks, metadata (`show -s`), base check, boundary check (shared `read_shallow`), diff (`diff-tree`), the partial-clone fallback, notes, the `-z` parser and kinds (Design); `error.rs` + `types.ts`: `commit_not_found`, `cancelled`.
2. [x] Fixture builder in tests (`tmp/rust-tests`, as `build.sh`) and tests:
   - root commit → base `null`, all files `A`, `oldKind` absent;
   - merge vs first parent and vs second parent (different file lists); octopus vs third parent;
   - inexact rename → `R`, `oldPath`, `similarity`, counts paired with the right file; binary → `null` counts; binary rename;
   - mode change → `M`, kinds `file` → `exec`, `0 / 0`; file → symlink → `T`; submodule add and update → kind `submodule`, `null` counts;
   - empty commit → `files: []`, totals 0; a merge whose tree equals its first parent → `files: []`;
   - odd names (space, tab, newline, quote, `é`) exact; a non-UTF-8 name → U+FFFD in `path` and its bytes in `pathBytes`; the collision fixture (`lat\xe9.txt`, `lat\xff.txt`, UTF-8 `lat\xef\xbf\xbd.txt`, and the same three as folder names) → separate entries with different `pathBytes` (none for the UTF-8 one); a non-UTF-8 rename → `oldPathBytes`; `D a` + `A a/b` in one commit → two entries;
   - Latin-1 message → UTF-8, also with `i18n.logOutputEncoding=ISO-8859-1` in the fixture config; full message with body, trailing newlines removed; committer ≠ author;
   - `diff.renameLimit=1` with 2 inexact renames → note `renames_skipped`, files as D + A;
   - partial clone (`file://` with `uploadpack.allowFilter`, `--filter=blob:none --no-checkout`) → `lines_unavailable`, all counts and totals `null`, no `binary`, an exact rename still `R`; a fake Git whose fallback fails too → `git_failed`;
   - `--depth` clone boundary → `boundary: true`, `files: []`, and no `diff-tree` run (a counting fake Git); a test hook between the shallow read and the second `%P` read deepens the clone → `history_changed`, never a root;
   - textconv and `diff.external` scripts that write a marker file are configured: `git show <oid>` writes it (positive control), `get_commit_details` does not;
   - errors: unknown OID → `commit_not_found`; a tree OID → `commit_not_found`; an OID with non-hex characters → `git_failed` and no spawn; a base that is not a parent → `git_failed`; base `null` for a commit with parents → `git_failed`; fake Git output over the limit → `output_too_large`; a slow fake → `git_timeout`; parser units for a path that starts with `:`, a `C` record, a `U` status (error), a numstat count mismatch (error).

#### Verification & Tests

- `cargo test`, clippy, fmt; `npm run typecheck`.

### [x] Task 2: Request slot, Tauri command, TypeScript service

#### Steps:

1. [x] `Details` slot (Design → Request order and cancel): claim, ownership check before each spawn and before the return, kill under the lock, `close_details`, shutdown; commands `get_commit_details` (with `epoch`, `seq`) and `close_details`; registered in `lib.rs`, shutdown on `RunEvent::Exit`.
2. [x] `types.ts` (`CommitDetails`, `ChangedFile`, `FileKind`, `FileStatus`, `Person`), `git.ts` `getCommitDetails(intent, root, oid, parent)` and `closeDetails(intent)`, `intents.ts` (`claim()` closes details too), `compare.ts` `comparisonBase`.
3. [x] Tests (test hooks as in `history.rs`): a newer request cancels an older slow one (fake Git that sleeps) → the old call returns `cancelled` within 1 s and its process group is gone (`kill(-pgid, 0)` fails); `close_details` without a new request stops a slow one; a request older than or equal to the slot → `cancelled` without a spawn; a late old request after a new epoch → `cancelled`; a late old `close_details` after a newer request does not cancel it; a cancel between metadata and diff → no `diff-tree` spawn; a cancel after `collect_limited` returned and before the return → `cancelled`; shutdown with a slow request returns within about 1 s and refuses new requests; `intents.claim()` sends `close_details(epoch, 0)`; `comparisonBase` for no parents, one, a merge with index 0 and 1, and an index out of range; `toAppError` keeps the two new codes.

#### Verification & Tests

- All validation commands pass. No details Git process is left after the tests (`ps -axo pid,comm,args | awk '$2 ~ /(^|\/)git$/' | grep -E "diff-tree|show -s"`, exit 1 = none).

### [x] Task 3: Selection and keyboard in the commit list

#### Steps:

1. [x] `history.ts`: `selection`, `drawer`, `drawerWidth`, `fileFolders`, `finding`, `findFailed`, `selectAt`, `move` (with the first-visible fallback), `selectOid`, `closeDrawer`; `loadMore()` returns the page in flight; branch change clears, refresh and retry keep (Design → Selection). `commitList.ts`: `indexOf(oid, hint)`.
2. [x] `CommitTable.tsx`: click selects; selected row `bg-sel` + `aria-selected`; `scrollToIndex` with `scrollPaddingStart`; `useHistoryKeys` in `HistoryView` (↑ ↓, Esc). No drawer yet: the selection is visible in the table only.
3. [x] Tests: `move` from no selection, at both ends, after a refresh where the row moved (scan); after a refresh with a deep selection (row 10 000, only page 1 loaded) and after a refresh where a force-push removed the OID, ↓ selects the first visible row; after a retry of a failed page ↑ ↓ work; `loadMore()` while a page is in flight returns that page's promise and starts no second request; `selectOid` while a scroll-triggered page is pending waits for it (fake timers still run, one request per page), loads pages until the row is loaded, stops on a newer selection, branch change, a refresh that replaces the session and a page error, and sets `findFailed` when the list is done without the row; a refresh starts first with `startHistory` held, then a parent click: no `loadMore` loop, timers run, no second page request, the search can be stopped, and after the new first page (`session !== commitsSession` until then) it continues on the new list; `select(rev)` clears and `refresh()` keeps the selection; `indexOf` with a right and a wrong hint; table: a click marks the row, ↓ marks the next row and scrolls it into view, ↑ at row 0 stays, keys with Meta/Alt and keys from the branch filter input do nothing, the selected row keeps its mark after the next page loads.

#### Verification & Tests

- All validation commands pass. Run the app on this repository: click a row, step with ↑ ↓ past the visible rows (the list scrolls, the header never covers the row), past row 500 on `tmp/fixtures/history-50k` (the next page loads).

— Review batch 1 (Codex): Tasks 1–3. —

### [x] Task 4: Details store and the drawer

#### Steps:

1. [x] `details.ts` (Design → Details store); created and disposed with the history store in `historyMount.ts`; `HistoryView` calls `show(selection.commit.oid, comparisonBase(selection.commit.parents))` when the selection changes while the drawer is open.
2. [x] `CommitDrawer.tsx` (Design → Drawer) without the files tree: header, message, hash copy, author / committer, date, refs, parents, totals, notices, loading, error + Retry; ✕ and Esc close it. `columns.ts`: the Refs-hidden step (Design → Table width).
3. [x] Check `navigator.clipboard.writeText` in the dev app. If it fails in the WebView, add `@tauri-apps/plugin-clipboard-manager` with only `clipboard-manager:allow-write-text` and record the decision.
4. [x] Tests: details store — five `show` calls within 50 ms → one call for the last key; a slow first result after a second `show` is dropped; `cancelled` is silent; error then `retry`; `clear()` and `dispose()` send `close_details` and drop a late result; a slow read, then a `show` every 33 ms for 1.2 s → one `close_details` at once (the old read ends with `cancelled` before the steps stop), no other close, and only the final delayed read publishes. The drawer header renders from `selection.commit` while the row is not loaded. Drawer — subject from the list before details arrive; body, committer line only when different; copy calls the clipboard and shows "Copied"; parent link calls `selectOid`; merge, boundary, `renames_skipped`, `lines_unavailable` notices; root shows "none". `columnsFor` at 340, 400 and 500 px: Refs hidden where needed, no horizontal overflow, Message ≥ 156 px at 340.

#### Verification & Tests

- All validation commands pass. Run the app on `tmp/m4-probe/repo`: root, merge, octopus, rename, Latin-1 message; window at 900 px with the drawer open: no horizontal scroll.

### [x] Task 5: Changed files tree and resize

#### Steps:

1. [x] `fileTree.ts` + `FileTree.tsx` (Design → Changed files tree), virtualized in the drawer; folder collapse through `fileFolders`.
2. [x] Drawer resize handle (Design → Resize).
3. [x] Tests: rows for nested paths with folders first and names sorted; the three colliding non-UTF-8 names (files and folders) give separate rows with separate keys and separate selection; `D a` + `A a/b` show a file `a` and a folder `a`; a text file from the partial fallback shows no counts and no `bin`, and the header has no totals; a folder chain becomes one row and splits when a second child appears; collapse hides a folder's rows and stays across commits; status letters and classes; `bin` and `sub`; a rename title has "from"; a D row is struck through; "name is not UTF-8" title; 10 000 files render only the visible rows; resize clamps at 260, 560 and the main-area limit.

#### Verification & Tests

- All validation commands pass. Run the app on `tmp/m4-probe/repo` and on this repository; compare the drawer with the mock preset "History" (screenshot in `tmp/`).

### [x] Task 6: Huge commits, stepping measurement, CSP, roadmap

#### Steps:

1. [x] `details_huge` builds `tmp/fixtures/details-huge` (Design → Measurements).
2. [x] `GITVIEW_AUTOSCROLL=step` mode; log lines through `dev_log`.
3. [x] Measure: the 100 000-file commit gate; the step mode on `history-50k` and `graph-wide`; the 5 000 exact renames and the skipped-renames notice in the app. Numbers into Decisions; a miss gets a fix in this task or a recorded decision.
4. [x] Packaged CSP check with the measurement bundle (`--features dev-options`, `tmp/target-measure`), as M3 Task 6: no CSP violation with the drawer open, the files tree and the copy button used; the normal bundle builds.
5. [x] Roadmap: M4 status; Deferred items in their milestones.

#### Verification & Tests

- All validation commands pass, manual checks above.
- User checks:
  - [x] Open a repository with merges; select a commit and step through the list with ↓ and ↑ for a while; the drawer follows, merges, the root commit and renames show their files; Esc closes the drawer, a click opens it again.
  - [x] Packaged `.app` (normal build): copy a hash and paste it in another app; resize the drawer; window at its minimum width with the drawer open.

— Review batch 2 (Codex): Tasks 4–6. —

## Decisions

- User checks of Task 6 passed, and the recorded step-gate exception (Decisions, Task 6) is accepted. User, 2026-12-08.
- Plan approved by the user, with the recommended answers to Open questions 1–5; implementation in autopilot mode with Codex review, option B; the user checks stay for the user. User, 2026-12-07.
- Branch `m4-details` from `m3-graph`; merging M1–M3 into `master` waits for the user. Agent, 2026-12-07.
- Changed files from one `diff-tree -r -z -M --raw --numstat` call, paired by order with a path check, not two calls [code-trace+agent-check: probe output]. Agent.
- Root commit with `--root --no-commit-id`, not a hard-coded empty-tree OID (SHA-256 safe) [inferred]. Agent.
- Submodule entries have `null` line counts, because Git counts the "Subproject commit" text line [code-trace+agent-check]. Agent.
- Output encoding fixed with `--encoding=UTF-8`, because `i18n.logOutputEncoding` changes the bytes [code-trace+agent-check]. Agent.
- The user's `diff.renameLimit` stays in force; a skip is shown as a notice [code-trace+agent-check]. Agent.
- One request slot with cancel instead of a queue; a 50 ms delay in the frontend. Agent.
- The drawer header uses the list row (subject, author, date, parents) at once, so stepping never shows an empty header [inferred]. Agent.
- Codex plan review (chat-005 msg-003), all findings accepted by agent: (Major) the details cancel needs a close without a replacement, an ownership check before each spawn and before the return, kill under the lock, an epoch close and a bounded shutdown; the claim is "one group not killed", not "one process" [code-trace+agent-check: `process.rs` returns without a final cancel check]; (Major) `loadMore()` returned at once while a page was in flight, so the parent search awaits the shared page promise [code-trace+agent-check: `history.ts:119`]; (Major) a kept selection whose row is not loaded blocked ↑ ↓ after a refresh → the selection keeps its `Commit`, and ↑ ↓ fall back to the first visible row [code-trace]; (Major) lossy display paths collide → `pathBytes` and segment keys [code-trace+agent-check: Codex fixture]; (Minor) unknown counts are not `bin`, totals `null`; numeric step gate; the cap applies in Rust before IPC; the boundary check brackets the shallow read with a second `%P` read.
- Codex re-review (chat-005 msg-005), both accepted by agent: (Major) a `show` with a new key closes an active read at once, before the delay; shutdown waits for retired requests too; (Major) a parent search without a live, published session waits for a store change instead of calling `loadMore` [code-trace+agent-check: Codex held `startHistory`]; (Minor) `selection.commit` in Task 4.
- Task 1: a missing OID makes `show` exit 128 with `fatal: bad revision '<oid>^{commit}'` (not `bad object`), so `bad revision` is also mapped to `commit_not_found` [code-trace+agent-check: `tmp/m4-probe/repo`]. Agent.
- Task 1: `details.rs` splits the read (`Reader`: limits, test hook) from the request (`Request`: cancel flag, process group, spawn under its lock). Task 2 adds the slot that owns the requests. Until then `mod details` has `#[cfg_attr(not(test), allow(dead_code))]`; Task 2 removes it. Agent.
- Task 1: the test fixture is built once into `tmp/rust-tests/details-fixture-v1` (a new layout needs a new version name); its config sets `i18n.logOutputEncoding=ISO-8859-1`, so every test also checks `--encoding=UTF-8`. Rename limit, textconv, partial and shallow tests use their own repositories. `test_support::cached_script` (moved from `history_tests.rs`) and `sh_input` (stdin for `update-index -z --index-info`, for non-UTF-8 paths) are shared. Agent.
- Task 2: a spawn happens under the **request's** state lock, and a claim cancels the current request (flag + `kill_group`) under that lock while it holds the slot lock. A request owns the slot exactly while it is not cancelled, so this is the same rule as "spawn under the slot lock" with a shorter lock [code-trace: `details.rs` `Reader::run`, `Details::claim`]. `Details::get` checks the flag once more after the read, so a cancel during the parse is `cancelled` too. Agent.
- Task 2: `close_details` with an intent older than or equal to the newest one returns `cancelled` (as `close_history` returns `history_session_expired`); the frontend ignores errors of close calls. `intents.claim()` sends both closes in parallel and waits for both. Agent.
- Task 3: the selected row is scrolled into view with fixed-row arithmetic (`rowScroll.ts` `scrollFor`), not `virtualizer.scrollToIndex` + `scrollPaddingStart`. The sticky header is inside the scroller, so TanStack's item offsets are 28 px above the real rows, and `scrollMargin` would also change `getTotalSize()` [code-trace: `@tanstack/virtual-core` 3.19.17 `getOffsetForIndex`, `_getLayoutTotalSize`]. Agent.
- Task 3: the row mark (`bg-sel`, `aria-selected`) is on the row wrapper, which renders on every table render anyway; the memo row (`CommitRow`) needs no `selected` prop. Agent.
- Task 3: a parent search also races its wait for a page with the stop signal (Codex note), so a stop during a pending page settles at once; an error or an end that comes during `loadMore` is checked before the next wait. The repository menu handles Esc in the capture phase and marks it handled, so Esc closes only the menu (mock). Agent.
- Task 3: the real-app key check (click, ↑ ↓ past the visible rows, past row 500 on `history-50k`) needs key input, which the agent cannot send without a macOS permission; it moves to Task 6, where `GITVIEW_AUTOSCROLL=step` drives `move()` in the dev app. Agent.
- Task 4: copy uses `@tauri-apps/plugin-clipboard-manager` (`writeText`, permission `clipboard-manager:allow-write-text` only), not `navigator.clipboard.writeText`. The agent cannot click in the WebView, and WebKit allows `navigator.clipboard.writeText` only during a real user gesture, so a check of it was not possible; the plugin has no such rule. The crate pulls in `arboard` with image support (more crates in the build). The packaged User check (copy and paste) verifies it. Agent.
- Task 4: the details store is made and disposed in the same effect as the history store (`historyMount.ts`, a `WeakMap` from history store to details store), so the table never remounts when it appears. Agent.
- Task 4: the Refs column hides only when the narrow Refs step does not fit even at the 4-lane cap (`MESSAGE_MIN + Date + 120 + 72 = 544` px), so tables of 544–709 px keep Refs 120 with fewer lanes, as in M3 [code-trace+agent-check: `columns.test.ts`]. Agent.
- Task 4: until Task 5, the drawer lists no files (only the count, totals, "No changed files" and the notices). The real-app check on `tmp/m4-probe/repo` needs a click; it moves to Task 6 together with the Task 3 key check (dev step mode plus screenshots). Agent.
- Task 5: a file row and a folder row can have the same path key (`D a` + `A a/b`); React keys and the selection use a type prefix, the collapsed set holds folder keys only. A file row's selected state is local to the tree (highlight only in M4). The tree has its own scroller inside the drawer (a flex column), so the drawer itself never scrolls. The real-app and mock screenshot check moves to Task 6 with the others (the drawer opens only on a click or a key). Agent.
- Task 6 Rust (`details_huge`, release, Git 2.50.1): read + JSON size per commit — one file 99 ms (first call, cold) / 0 MB; 2 000 inexact renames (renames skipped, 4 000 files) 101 ms / 0.4 MB; 5 000 exact renames 131 ms / 0.8 MB; 100 000 files changed 522 ms / 10.3 MB (JSON 11 ms); 100 000 files added 465 ms / 8.6 MB [code-trace+agent-check]. Agent.
- Task 6 huge-commit gate (`GITVIEW_AUTOSCROLL=details`, time from the selection to the first file row, longest rAF frame gap meanwhile): release bundle (`dev-options`) 100 000 files changed 595 ms / gap 77 ms, 100 000 added 544 ms / 97 ms, 5 000 renames 118 ms / 19 ms, 4 000 files 115 ms / 18 ms; dev build 1 206 / 142 ms and 1 047 / 105 ms. Gate ≤ 2 s and no gap > 500 ms: **pass**, so no file cap (Open question 5) [code-trace+agent-check: `tmp/m4-measure/rel-huge.log`, `details-huge.log`]. Agent.
- Task 6 step gate (`GITVIEW_AUTOSCROLL=step`, 300 steps at 33 ms, release bundle, three runs per fixture; the drawer opens first and is timed alone): `history-50k` stepping p95 18–19 ms, max 20–29 ms, 0–1 of ~660 frames > 25 ms; `graph-wide` p95 18–19 ms, max 20–21 ms, 0 frames > 25 ms; idle reference p95 17–18 ms. Drawer open alone: max 18 ms (`history-50k`), 18–52 ms (`graph-wide`). Details calls: 0 started during the steps, exactly 1 started and finished after the last step, 0 cancelled or failed; the drawer ends on the last commit; no Git child process 1 s later. Dev build `step:600` on `history-50k`: selection passes row 500 (row 599, the next page loaded), same call counts [code-trace+agent-check: `tmp/m4-measure/rel2-*.log`, `step-50k.log`]. Agent.
- Task 6, the step gate **fails** on two points, recorded as an exception (agent, awaiting user confirmation; Codex accepts the deferral for this batch, chat-006 msg-008): (1) stepping p95 is 0–2 ms above the idle p95 (for example `graph-wide` run 1: 19 vs 17 ms); the cause is not known. (2) One long frame when the drawer opens: in the closed-drawer flow (`GITVIEW_AUTOSCROLL=step-closed`, the first ↓ opens the drawer and the steps go on) 83–115 ms before the batch 2 fixes and 49–68 ms after them, 65–120 ms after the start, 3 of 3 release runs on `history-50k` each time (`graph-wide` ≤ 41 ms). With `step` (drawer opened alone first) the opening frame is 18–67 ms and the stepping after it max 20–29 ms. So the long frame belongs to opening the drawer, once per open, not to stepping; its cause is not found (Deferred). Both flows stay as dev modes so the check can be repeated [code-trace+agent-check: `tmp/m4-measure/fix-step*.log`, `rel2-*.log`]. Agent.
- Task 6 CSP: the measurement bundle (`--features dev-options`, `CARGO_TARGET_DIR=tmp/target-measure`, run from `src-tauri/`, so it lands in `src-tauri/tmp/target-measure`, which is git-ignored) logged no `csp:` line in any run: drawer open, files tree with up to 100 000 rows, notices, parent links, `history-50k`, `graph-wide`, `details-huge`, `tmp/m4-probe/repo` [code-trace+agent-check: grep exit 1]. The M3 listener and its positive control stay valid. The copy button needs a real click (User check 2). The normal bundle (`npm run tauri build -- --bundles app`) builds, exit 0. Agent.
- Task 6 real-app checks (also for Tasks 3–5, through `step:N` on `tmp/m4-probe/repo` at 900 × 700 and screenshots in `tmp/m4-measure/`): Latin-1 message, merge, octopus (notice, three parent links, two files), mixed commit (D struck, A, R, M, `bin`, exec icon, T with link icon), root ("none", body, committer lines); at the 900 px minimum the table shows Graph, Message and Date with no horizontal scroll. Two layout defects found and fixed in this task: the 64 px label column was too narrow for "Committed" (now `auto`), and the 40 % height cap was on the whole header block, so a two-line body was cut at 700 px height (now only the message block has the cap, as Design says) [code-trace+agent-check: `probe-13.png` → `probe-14c.png`]. Native key delivery, the copy button and drag resize stay in the User checks. Agent.
- Codex review of batch 2 (chat-006 msg-008), all accepted by agent after reproducing them [code-trace+agent-check]: (Major) the files pane could get zero height at 900 × 560 with a long body, committer rows and notices → new drawer layout (Design → Drawer); measured in headless Chromium at 900 × 560 with drawer widths 260 and 320, worst case (long body, committer, merge, `findFailed`, `renames_skipped`, `lines_unavailable`): upper block 245 px (scrolls), message 168 px (scrolls), notices 93 px (scroll), files 72 px [`tmp/m4-measure/layout/`]. (Major) the default `TextDecoder` dropped a leading BOM, so `\ufeffdir/…` and `dir/…` got one key → `ignoreBOM: true` on both decoders. (Major) `messageBody` split only on `\n\n`; a CRLF or whitespace-only separator lost the body → Git's blank-line rule. (Minor) a folder chain hid a saved collapse → the chain stops at a collapsed folder. Regression tests for each; all five new tests fail on the old code. Measurement record corrected as Codex asked (p95 0–2 ms, cause unknown, gate failure explicit), and the closed-drawer flow is a repeatable dev mode (`step-closed`).
- Codex review of batch 1 (chat-006 msg-004), accepted by agent: (Major) `closeDrawer()` did not stop a parent search, so a later page could select the parent and open the drawer again, and a far parent kept loading pages [code-trace+agent-check: both new regression tests fail without the fix]. Fix: `closeDrawer()` stops the search and clears `finding` / `findFailed`. The native key check stays a User check (step mode does not test key delivery).
- Codex approved the plan (chat-005 msg-007), with an implementation note for Task 3: a stopped search also settles its store-change wait and removes its listener, even when no watched field changes.

## Deferred

- Parent selector for merges: M5b (the API already takes `parent`).
- "Open in tab", file double-click, Enter: M5a.
- M5a `get_file_diff` takes `pathBytes` back for a path that is not UTF-8 (the payload carries it from M4).
- Saved drawer width and collapsed folders: M6.
- A details cache (stepping back reads Git again, ~20–50 ms).
- The one long frame (49–68 ms after the batch 2 fixes, release, `history-50k`) when the drawer opens, and the 0–2 ms p95 excess while stepping (Decisions, Task 6). Causes not found; a profile in Web Inspector is the next step.
- Author time zone, signature status and notes in the drawer.
- A file filter in the drawer (the commit tab has one in M5a).

## Open questions

All five decided by the user (2026-12-07): the recommended answers.

1. Shallow boundary commit — recommended: show "the parent commit is not in this shallow clone" and no files, because Git's own `--root` view lists every file as added, which is wrong for that commit [code-trace+agent-check: 18 files "added" in the probe]. Alternative: show that list with a warning.
2. Partial clone without blobs — recommended: show the files without line counts (exact renames only) and a notice, because the full command fails and fetching is not allowed (ADR-002) [code-trace+agent-check]. Alternative: an error.
3. Narrow window with the drawer open — recommended: hide the Refs column below 544 px of table width and show the selected commit's labels in the drawer, because at the 900 px minimum the table is 340 px [inferred: arithmetic]. Alternative: the drawer overlays the table in narrow windows.
4. Another branch selected — recommended: clear the selection and close the drawer (mock), because the commit may not be in that history [docs-trace: mock `selBranch`]. Refresh keeps both.
5. Huge commits — recommended: no file cap unless the Task 6 gate fails, because Git needs 0.36 s for 100 000 files and the tree is virtualized [code-trace+agent-check: Git time; inferred: UI]. Alternative: always cap at 20 000 files.
