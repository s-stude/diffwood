# Plan: Range Selection of Commits With a Combined Diff

Status: done. Updated: 2026-12-13.

> For agentic workers: use superpowers:executing-plans (or subagent-driven-development) task by task. One task = one commit.

## Validation Commands

- `npm run lint`
- `npm run typecheck`
- `npm test`
- `npm run build`
- `(cd src-tauri && cargo fmt --check && cargo clippy --all-targets -- -D warnings && cargo test)`
- Before a native build: `df -h /System/Volumes/Data` (warn below 30 GiB, stop below 15 GiB without approval). Probes go in repo-root `tmp/`.

## Goal

> "miltiple commit selection and file changes view on the right side bar and on a hotkey - open a tab with file diff view for taht multi commit selection"

The user selects a sequence of adjacent commits in the History table. The drawer on the right shows the combined changed files of that sequence. Enter opens a tab with the file diff view for the same sequence. User rule: "user is able to select a sequence of commits only … only within one history pane we allow to select many sequential commits". No ⌘-click spot selection, no selection across panes.

## Keep

- A plain click, ↑ ↓, Page Up/Down, Home/End: one commit, as now (they also end a range).
- Single-commit drawer, commit tab, merge parent selector, details and diff caches.
- `get_commit_details` / `get_file_diff` without the new flag: base must be a parent, as now.
- `src/views/commit/DiffViewer.tsx` and `src/diff/*`: no change (the branch `master-worktree-diff-word-wrap` changes them).
- Double-click on a row opens that one commit.

## Remove / Add

- Add: optional `range: { oldest: string; commits: string[] }` argument on `get_commit_details`; optional `range: bool` on `get_file_diff`.
- Add: error code `range_invalid` (Rust `ErrorCode`, `APP_ERROR_CODES`).
- Add: `rangeAnchor` in the history store, actions `extendAt(index)` and `extend(delta)`, memoized selector `selectedRange()`.
- Add: `range` field on `CommitTab`; helpers `tabId(tab)`, `tabBase(tab)`.
- Add: range summary in `CommitDrawer`, range label in `TabBar`, "Base" label in the commit view header.
- Add: `docs/adr/005-range-comparison.md`.
- Add: backlog item for non-contiguous selection.
- Change: `detailsDepsFor` in `src/app/historyMount.ts` forwards the range; `src/components/shortcutList.ts` rows.

## Design

### Selection (frontend)

- `HistoryState.rangeAnchor: Selection | null`. `selection` stays the focus row (the row ↑ ↓ moves). No anchor = one commit.
- ⇧-click on a row: `extendAt(index)`. The anchor is the current `selection` when `rangeAnchor` is null (no selection at all: a plain `selectAt`). The focus becomes the clicked row. `extendAt` also ends a pending `selectOid` search (`stopSearch`).
- ⇧↑ / ⇧↓: `extend(±1)`, the same rule, clamped to the loaded rows. Shrinking through the anchor is allowed (anchor = focus → one commit).
- `selectAt`, `move`, `page`, `selectEdge`, `selectOid`, `select(rev)`, `retry`, `closeDrawer` set `rangeAnchor: null`. Installing a new `CommitList` (`history.ts:247`, the first page of a new session, also the refresh page) sets `rangeAnchor: null`; a page appended to the same session keeps it. So a Shift-click on the old list during a refresh cannot survive the refresh.
- `selectedRange(s): { commits: Commit[]; newest: Commit; oldest: Commit } | null` — `commits` newest first from `list.commitAt`; null when no anchor, when either row is not in `list`, or when anchor = focus. Memoized on `(list, count, anchor oid, focus oid)` so table renders do not rebuild it. Row highlight uses only the two indices (`min ≤ i ≤ max`).

### Range rule

- S = the selected rows, newest first. `oldest` = last row, `newest` = first row.
- base = first parent of `oldest`, or the empty tree when `oldest` is a root commit. The diff is `diff-tree <base> <newest>`. The oldest commit is therefore compared like a single commit in the drawer (first-parent comparison).
- **Validity (Rust, Git decides, no inference from loaded pages)**. With `|S| ≥ 2`:
  1. `git merge-base --is-ancestor <oldest> <newest>` exits 0;
  2. the OID set of `git rev-list --max-count=<|S|> <newest> ^<oldest>` equals S without `oldest` (the extra count finds one commit too many).
  Rule 2 means: every commit that `newest` brings and `oldest` does not have is selected, and nothing else is. Together with the base this is the set `<base>..<newest>`, except that a merge as `oldest` brings its merged side, exactly like the single-merge drawer.
- Input checks before Git: at least 2 OIDs, no duplicates, `oldest != newest`; else `range_invalid`.
- Shallow: any selected commit that is a shallow boundary (not only `oldest`) → `range_invalid`, because Git's local set can look complete while older side commits are missing.
- Only these give `range_invalid`: the input checks, `is-ancestor` exit 1, a set mismatch, a selected boundary. A Git error, a missing object, a timeout or a cancel keeps its own code and path (Retry stays).
- A failed check → `AppError { code: "range_invalid", message: "The selected commits are not one line of history. Select all commits of a merged branch, or fewer commits." }`. A shallow `oldest` (`is_boundary`) → `range_invalid` "The changes are not known: the selection reaches the end of this shallow clone."
- The frontend shows `range_invalid` as a warn notice without Retry (drawer and tab).
- **Selection identity.** The same `newest`, `oldest` and base can stand for different selected rows in two histories (Codex: `O(B), N(O), X(O), M(X,N)`; from tip N rows `N,O,B`, from tip M rows `M,N,X,O,B`; N..O is valid in the first and invalid in the second). So `selectionId = <count>:<FNV-1a 64 hex of the OIDs joined by "\n">` (`src/services/range.ts`) is part of every range identity: details request equality, drawer and tab matching, cache key, retry (with the full argument kept), and the tab id. The diff content key stays `diffKey(oid, base, fileKey)` (same trees).
- Codex proved the identity `(anc(newest) − anc(oldest)) ∪ {oldest}` = the selected set, and the extra commits of the first-parent comparison = `anc(oldest) − anc(base) − {oldest}`, over all 32,768 six-commit DAGs [code-trace+agent-check, msg-004].
- Merge cases [code-trace+agent-check by Codex on two graphs; inferred for the rest]:
  - `M(A,T), T(O), A(B), B(O)`, rows `M,T,A,B,O`, select `M,T,A`: rev-list `M ^A` = {M,T} = S∖{A} → valid. Base B; `B..M` = {M,T,A}.
  - `N(M), M(B,T)`, select `N,M`: rev-list `N ^M` = {N} → valid. The diff holds T's changes, the same as the single drawer of M. User decision A, see Decisions.
  - merge as `newest` with only part of its side branch: rule 2 fails.
  - octopus with one arm not selected: rule 2 fails.
  - two adjacent rows of parallel lanes (siblings): rule 1 fails.
  - criss-cross merges and merged unrelated roots: Git's rev-list gives the set; tests check it.
  - a range of one row: a plain single commit, merge parent selector included.

### Backend (Rust)

- `check_base` stays for requests without a range.
- `Details::read(..., range: Option<&RangeArg>)` with `RangeArg { oldest: String, commits: Vec<String> }`: validates every OID format, requires `commits[0] == oid` and `commits.last() == oldest`, runs rules 1–2 (`Steps::check_range`), requires `parent` = first parent of `oldest` (or `None` for a root `oldest`). Metadata (`parents`, `author`, `message`) is that of `newest`; `base` = the given parent.
- **Empty tree.** `diff-tree --root <oid>` compares a non-root commit with its parent (`details.rs:307`, checked by Codex: 1 path vs 250). A range with base `None` passes the empty tree OID and `newest` as two arguments to both diff-tree attempts (`-M` and `-M100%`). The empty tree OID comes from `git hash-object -t tree --stdin` with empty stdin, so SHA-256 repositories work.
- `FileDiffs::read(..., range: bool)`: with `range`, base `None` = absent old side (already so); base `Some(b)` needs `merge-base --is-ancestor <b> <oid>` in place of `check_base`. The full set check stays in the details read; a file diff without valid details is never requested by the UI.
- `docs/adr/005-range-comparison.md`: the flag, the two Git checks, the empty tree, the error code.

### Stores and requests

- `getCommitDetails(slot, intent, root, oid, parent, range?: RangeArg)`, `getFileDiff(..., range = false)`.
- `detailsDepsFor` (`historyMount.ts:51`) forwards `range` for both slots; `detailsDeps.test.ts` asserts the `invoke` arguments for drawer and tab.
- `DetailsKey` = `{ oid, base, selectionId: string | null }`; `show(oid, base, range?: RangeArg)`. Cache key adds `selectionId`. Errors are not cached (as now).
- File diff request gets `range: boolean`; `diffKey(oid, base, fileKey)` stays (same trees, same paths = same diff).

### Tabs

- `CommitTab.range: TabRange | null` with `TabRange = CommitRange & { oldestCommit: Commit }` (`CommitRange = { oldest, commits, id }` in `src/services/range.ts`); `commit` = newest. `OpenOptions.range?`.
- `tabId(tab)`: `range ? \`range:${range.oldest.oid}..${commit.oid}:${range.selectionId}\` : commit.oid` (internal key only, never shown as a Git expression). `tabBase(tab)`: `range ? comparisonBase(range.oldest.parents) : comparisonBase(commit.parents, parent)`. Every id use of `tab.commit.oid` and every `comparisonBase(tab.commit.parents, tab.parent)` in `CommitView.tsx`, `TabBar.tsx`, tab retain keys and saved views goes through these helpers.
- `CommitBar` returns null for a range tab. TabBar label: `{n} commits` + `oldest7 – newest7`; title: "oldest7 – newest7 (both included)".
- Commit view header: "Base · <base7 or empty tree>" and "Commit · <newest7>" for a range.
- A single tab of `newest` and two ranges that end at `newest` are three tabs; each keeps its own file, filter and saved view.

### Keys and opens

- Enter: with `selectedRange()` → `tabs.open(newest, { range })`; else as now.
- Drawer "Open in tab" and file double-click open the range tab when the drawer shows a range. Row double-click opens the single commit.
- No new ⌘ key, so no clash with the menu accelerators (`src-tauri/src/menu.rs`).

### Drawer for a range

- Title "Commit range". The data shown (files, error, retry, file opens) is matched on the full key `{ newest, base, selectionId }`, not on the focus OID (the focus is the oldest row after a downward selection).
- Top: "N commits · oldest7 – newest7 (both included)"; copy button copies `git diff <base> <newest>` with full OIDs; for a root-inclusive range `git diff $(git hash-object -t tree /dev/null) <newest>`; date span `fullDate(oldest.time) – fullDate(newest.time)`; up to 8 subjects newest first, then "and N more".
- Then "Changed files (n)", +/− stats, notes, filter and file tree of the range details; `range_invalid` as a warn notice and no file list.

## Review Focus

- ⇧-click with no selection: plain click. ⇧↑ ⇧↓ at the list ends: clamp. Shrinking through the anchor: one commit. Task 2.
- Refresh, retry or branch change during a range, and a ⇧-click on the old list while a refresh waits: the range ends when the new list is installed. An appended page keeps it. Task 2.
- Merge graphs (both Codex graphs, partial side branch, octopus arm, siblings, criss-cross, merged unrelated roots): Rust tests that compare with an independent `git rev-list` call. Task 1.
- Root-inclusive range: a file created at the root and untouched later, a later addition, a file added then deleted; statuses, totals, absent old side. Task 1.
- Drawer after a downward selection, a late response of an older key, and an invalid range: shows only the current key. Task 4.

## Tasks

### [x] Task 1: Rust range check, empty tree and flags

#### Steps:

1. [x] `details_tests.rs`: `range_linear_three_commits`, `range_codex_merge_mta_valid`, `range_oldest_merge_valid`, `range_partial_side_branch_invalid`, `range_octopus_missing_arm_invalid`, `range_siblings_invalid`, `range_criss_cross`, `range_unrelated_roots_merged`, `range_root_inclusive_empty_tree` (root file untouched later, later addition, added-then-deleted file absent), `range_shallow_any_selected_boundary_invalid` (oldest and interior), `range_input_duplicates_or_same_endpoints_invalid`, `range_missing_object_is_not_range_invalid`, `range_codex_two_histories` (both selections from msg-004), `range_parent_must_be_oldest_first_parent`, `non_range_still_needs_parent`. Graph tests assert validity against a separate `git rev-list` call in the test, not against the code under test.
2. [x] `file_diff_tests.rs`: `range_file_diff_spans_commits`, `range_file_diff_root_base_absent_old`, `range_file_diff_refuses_non_ancestor`.
3. [x] Run `cargo test` — new tests fail.
4. [x] Implement `RangeArg`, `ErrorCode::RangeInvalid` (`range_invalid`), `Steps::check_range`, `Steps::empty_tree`, `range` on `Details::read/get`, `FileDiffs::read/get` and both commands (`Option`, default none/false).
5. [x] Write `docs/adr/005-range-comparison.md`, add it to `docs/adr/README.md`. Add `range_invalid` to `APP_ERROR_CODES` (`src/services/types.ts`) so the frontend build stays in step.
6. [x] Commit `feat(git): range comparison with a Git set check and an explicit empty tree` (with this plan file).

#### Verification & Tests

- `(cd src-tauri && cargo fmt --check && cargo clippy --all-targets -- -D warnings && cargo test)`
- `npm run typecheck && npm test`

### [x] Task 2: Range selection in the History table

#### Steps:

1. [x] `src/app/history.test.ts`: `extendAt` sets anchor and focus; `selectedRange` newest/oldest/commits in both directions; `extend` clamps; shrink through anchor; `selectAt`, `move`, `select(rev)`, `retry`, `closeDrawer` clear the anchor; a new list from `refresh` clears it, also after a ⇧-click during the refresh; an appended page keeps it; `extendAt` stops a pending `selectOid`; `selectedRange` returns the same object while the inputs are the same.
2. [x] `useHistoryKeys` test: ⇧↑ / ⇧↓ call `extend`; plain ↑ ↓ call `move`.
3. [x] `CommitTable.test.tsx`: ⇧-click marks all rows between as `aria-selected`; plain click ends it.
4. [x] Implement in `history.ts`, `useHistoryKeys.ts`, `CommitTable.tsx` (`onClick={(e) => e.shiftKey ? extendAt(i) : selectAt(i)}`; `onMouseDown` with `shiftKey` prevents text selection).
5. [x] `shortcutList.ts`: "⇧↑ ⇧↓ / ⇧-click — Select a range of commits"; Enter "Open the commit or the range in a tab" (the Enter text is true after Task 3; same branch, so acceptable). Update `shortcuts.test.ts` if needed.
6. [x] Commit `feat(history): select a range of adjacent commits`.

#### Verification & Tests

- `npm run lint && npm run typecheck && npm test`
- Manual: ⇧-click in `npm run tauri dev` highlights the rows; the drawer still shows the focus commit. (Done with the debug mode `range:A:B[:open]`, see Task 4.)

### [x] Task 3: Range tab on Enter

#### Steps:

1. [x] `detailsDeps.test.ts`: the range reaches `invoke` for both slots. `git.test.ts`: `range` in `get_commit_details` and `get_file_diff` args. `details.test.ts`: cache key differs by `selectionId`; a warm cache for the valid pair `N,O` is not used for the triple `N,X,O` and the other way. `range.test.ts`: `selectionId` is stable and differs for the two selections.
2. [x] `tabs.test.ts`: `open(newest, { range })` id `range:<oldest>..<newest>`; reopen activates; single tab of `newest` and two ranges ending at `newest` are separate, each with its own file and saved view; the two Codex selections with the same endpoints are two tabs (Enter with the earlier tab open opens the other one); `tabBase`; `setParent` does nothing on a range tab.
3. [x] `useHistoryKeys` test: Enter with a range calls `open` with `range`.
4. [x] `CommitView.tabs.test.tsx`: range tab requests details with the range arg and file diffs with `range: true`, base = first parent of oldest (null for a root); header "Base ·"; no commit bar; `range_invalid` shows the warn notice. `TabBar.test.tsx`: "3 commits" label.
5. [x] Implement `range` in `git.ts`, `details.ts`, `fileDiff.ts`, `historyMount.ts`; `tabId`, `tabBase` in `tabs.ts`; use them in `CommitView.tsx`, `TabBar.tsx`, `CommitBar.tsx`; Enter in `useHistoryKeys.ts`. `DiffViewer.tsx` unchanged.
6. [x] Commit `feat(tabs): open a commit range in a tab`.

#### Verification & Tests

- `npm run lint && npm run typecheck && npm test && npm run build`
- Manual in `npm run tauri dev`: select a range, Enter, step files with ↑ ↓, compare with `git diff --stat <oldest>^ <newest>`, close with ⌘W. (Done with the debug mode `range:A:B[:open]`, see Task 4.)

### [x] Task 4: Drawer shows the range

#### Steps:

1. [x] `CommitDrawer.test.tsx`: range title, "3 commits · a – b (both included)", 8 subjects + "and N more", files of the range details; correct data after a downward selection (focus = oldest); a late response for an older key is not shown; `range_invalid` warn notice, no Retry, no files; "Open in tab" and file double-click open the range tab at that file; row double-click still opens one commit.
2. [x] Implement `useDrawerDetails` (moved to `src/views/history/useDrawerDetails.ts` with `useRange`, so it is testable) (range → `show(newest.oid, base, { oldest, commits })`), a `RangeDrawer` (`src/views/history/RangeDrawer.tsx`, sharing `Files`, `FilterField`, `Notice`, `CopyText` of `CommitDrawer.tsx`), range opens in `HistoryView.tsx`.
3. [x] Commit `feat(history): drawer shows the changes of a commit range`.

#### Verification & Tests

- `npm run lint && npm run typecheck && npm test && npm run build`
- Manual in `npm run tauri dev`: ranges over a merge (whole side branch, part of it), a root-inclusive range.
- Native check 2026-12-13 on `tmp/range-demo` (a repository with a merge), with `GITVIEW_AUTOSCROLL=range:A:B[:open]` (debug builds; selects as ⇧-click and opens as Enter) and window screenshots: `range:1:5` drawer shows 5 commits, files b.txt, c.txt, s1.txt, s2.txt (+4 −1); `range:1:5:open` range tab with "Base · d947a6f" and the b.txt diff; `range:2:3` (merge + part of its side branch) shows the "not one line of history" warning, no Copy, no Open in tab; `range:5:7` (root-inclusive) shows a.txt and b.txt added. The real ⇧-click and keys were not driven (computer use was off); their handlers have unit tests. The check found that the tab sidebar showed only the newest commit's subject; fixed to "N commits" and the inclusive span.

### [x] Task 5: Docs and backlog

1. [x] Backlog item `docs/backlog/no-non-contiguous-commit-selection.md` (workflows:backlog): ⌘-click spot selection and "selected commits only" diffs; why it waits (per-file replay of changes).
2. [x] README feature list: range selection line. No `docs/product/` in this repo, so no product-docs close.
3. [x] Set this plan to `done`, tick the boxes. Commit `docs: range selection plan done, backlog item`.

## Decisions

- Range diff (base = first parent of the oldest selected commit, oid = newest), not a union of per-commit changes — user, 2026-12-13.
- Only adjacent rows in one History pane, by ⇧-click and ⇧↑ ⇧↓; no ⌘-click — user, 2026-12-13.
- Validity is decided by Git in Rust (`is-ancestor oldest newest` + bounded `rev-list newest ^oldest` set equality), not by the loaded `parents` in the frontend: a closure rule on loaded parents both refused valid and accepted invalid selections [code-trace+agent-check: Codex msg-002, two graphs] — agent + peer.
- Range validity has a selection identity (count + hash of the selected OIDs) in caches, matching and tab ids [code-trace+agent-check: Codex msg-004] — peer.
- Only a real selection problem gives `range_invalid`; Git failures keep Retry. Any selected shallow boundary is refused [inferred: Codex msg-004] — peer.
- Review of Tasks 1–3 (Codex msg-007, msg-009), fixed in 34c7ec6, 641c95f, b81738d: the anchor is resolved in the current list; the shallow snapshot is taken first and kept current (`history_changed` on a deepen); a reopened range tab takes fresh commit data and the same key reads again after an error; the sidebar names the real range base, only for valid details; missing selected OIDs give `commit_not_found`, checked with `rev-list --no-walk` arguments, never stdin (a stdin batch of 200 OIDs hung on macOS pipes) [code-trace+agent-check] — peer + agent.
- Root-inclusive range diffs against an explicit empty tree OID, not `--root` [code-trace+agent-check: `details.rs:307`, Codex] — agent + peer.
- Enter opens the range tab; no new ⌘ key [code-trace: `menu.rs:111-152`, `shortcuts.ts`] — agent.
- Explicit range argument instead of a relaxed default check, so single-commit requests keep the M4 parent check [code-trace: `details.rs:343`] — agent.
- Tab model and Enter (Task 3) come before the drawer opens (Task 4), so no commit exposes an open action without a working tab [docs-trace: Codex msg-002 item 7] — peer.

- A merge as the oldest selected commit is compared with its first parent, like the single-commit drawer; its merged side is in the diff without being selected — user (option A), 2026-12-13.
- Work loop B: 3 tasks, then a Codex peer-chat review — user, 2026-12-13.
- Review of Tasks 4–5 (Codex msg-014): the single-commit drawer matches its full request key (a range result for the same newest commit or a stale range error is not shown); Copy appears only for validated range details and uses their base; `HistoryDrawer` keeps the files filter across single ↔ range while the drawer is open [code-trace+agent-check] — peer.

## Deferred

- Non-contiguous (⌘-click) selection and "selected commits only" diffs: backlog item in Task 5.

## Open questions

None.
