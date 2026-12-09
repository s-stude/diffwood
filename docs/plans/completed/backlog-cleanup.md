# Plan: Backlog and Deferred Items Cleanup

Status: done. Updated: 2026-12-09.

## Validation Commands

- `npm run lint`
- `npm run typecheck`
- `npm test`
- `npm run build`
- `(cd src-tauri && cargo fmt --check && cargo clippy --all-targets -- -D warnings && cargo test)`
- Stale-reference grep after each task that closes an item: `grep -rn "<closed-slug>" docs README.md --exclude-dir=completed` (no hit outside `docs/plans/completed/backlog-cleanup.md`).

## Goal

User request: "backlog items and deferred plan items. write plan, peer chat review, implement + review, commit." Scope: the 14 open items in `docs/backlog/` and the open items in the "## Deferred" sections of `docs/plans/completed/*.md`. Each item is checked in the code, then sorted into "do now" or "stays in the backlog" with a reason. Items that need a user decision or a manual check on a real or clean Mac stay. A deferred item that is not done and not yet in the backlog gets a backlog file. A done item is closed (`git rm`) in the commit that does it.

## Keep

- All behaviour that is not named in a task below.
- The commit tab details cache (`createDetailsStore(..., { cache: {} })`, 32 MB budget) and its `retain` rule.
- `FOLD_MAX_CHANGES = 1000` and the Monaco 0.58.0 version.
- Settings file format and location.

## Remove / Add

- Close (git rm) when its task is done: `locate-timing-test-flaky-under-load.md`, `many-changes-file-not-folded-without-notice.md`, `inline-mode-added-file-shows-empty-removed-line.md`, `details-drawer-has-no-cache.md`, `tab-switch-reads-the-file-again.md`, `drawer-has-no-file-filter.md`, `horizontal-scroll-restore-sometimes-zero.md` (only if Task 9 finds and fixes the cause).
- Edit: `tabs-no-reorder-or-bulk-close.md` (middle-click close done; reorder and "close other tabs" stay).
- Add backlog files (Task 10) for deferred items that are not done and not filed yet (list in Task 10).
- Update `docs/release-notes.md` "Known limits" in each task that removes a limit.

## Triage

Evidence marks: **[code+check]** read in code and re-checked by hand; **[code]** traced in code; **[docs]** taken from docs only; **[inferred]** reasoned, not run.

### Backlog items (14)

| Item | Decision | Reason |
|---|---|---|
| `locate-timing-test-flaky-under-load` | do now (Task 2) | The test proves that `locate` does not wait for a background child that holds stdout. A longer child and a longer timeout keep that proof and give room for load [code+check: `locate.rs:306–313`]. |
| `many-changes-file-not-folded-without-notice` | do now (Task 3) | `worth: yes`; the user asked for the notice. `DiffArea` already shows notices; `DiffResult.changes` has the count [code+check: `CommitView.tsx:242,298–337`, `DiffViewer.tsx:216`]. |
| `inline-mode-added-file-shows-empty-removed-line` | do now (Task 4) | For an added file (`gv-no-old`) there are no real removed lines, so a rule scoped to `gv-no-old` cannot hide a real one [code: `DiffViewer.tsx:239`, Monaco `diffEditorViewZones.js:178,193`]. |
| `details-drawer-has-no-cache` | do now (Task 5) | The store already has a byte-budget LRU cache; only the drawer store does not use it [code+check: `historyMount.ts:161–162`, `details.ts:45–105`]. Complete details of (oid, base) do not change; incomplete ones (`boundary`, `lines_unavailable`) depend on the objects in the repository and are not cached (Design → Cache rules) [code+check: `details.rs:245–260`; Codex msg-002]. |
| `tab-switch-reads-the-file-again` | do now (Task 6) | Same pattern for the file diff store, keyed by `diffKey` (oid, base, encoded file key) [code+check: `fileDiff.ts:40,102–110`]. A `state: "unavailable"` diff is a success but is not cached [code+check: `file_diff.rs:424–436`]. |
| `drawer-has-no-file-filter` | do now (Task 7) | `FileTree` already takes `filter` [code+check: `FileTree.tsx:17,118`]; the commit tab has the input to copy [code: `ChangedFiles.tsx:92–104`]. User check for the look. |
| `tabs-no-reorder-or-bulk-close` | part now (Task 8): middle-click close | Middle-click close is a standard change [code: `TabBar.tsx`]. It uses `mouseup` (button 1), not `auxclick`: the minimum macOS is 13.3 [code+check: `tauri.conf.json:41`] and WebKit has `auxclick` only from Safari 18.2 [docs: Codex msg-002, webkit.org blog 16301]. Reorder (drag) and "close other tabs" (needs a menu) stay: the item's unknown (does the user need them with 20 tabs) is the user's. |
| `horizontal-scroll-restore-sometimes-zero` | investigate now (Task 9), time box | `worth: yes`. Not traced yet; intermittent. Fix only with a reproduction; else record the findings in the item and keep it. |
| `monaco-keeps-last-closed-commit-view` | stays | ~46 KB, not growing [docs: item]. The fix (detach the host on unmount) runs in an effect cleanup, which React StrictMode calls on a live mount in dev (`main.tsx:17`) [code]; risk is larger than the value. |
| `drawer-open-long-frame` | stays | Needs a Web Inspector timeline of the release build by hand; cause unknown [docs: item]. |
| `drawer-shows-no-time-zone-signature-or-notes` | stays | User decision: which of the three the user wants [docs: item]. |
| `webcontent-memory-grows-130mb-with-50k-commits` | stays | Needs a heap investigation by hand; no user-visible problem [docs: item]. |
| `safari-heap-check-inconclusive` | stays | Manual Safari Web Inspector work [docs: item]. |
| `clean-mac-install-check` | stays | Needs a second macOS and the user's hands [docs: item]. |

### Deferred items in completed plans

| Plan | Item | Decision | Reason |
|---|---|---|---|
| m1 | `permission_denied` text could say where to change access | do now (Task 1) | One message in `repo.rs:133–136` [code+check]. |
| m1 | Error messages show `/Users/…`, the mock shows `~/…` | do now (Task 1) | Messages in `repo.rs:36,49,54,120,131,135,138,201` [code+check]. |
| m1 | Process timeout and cancellation for Git commands | done | `history.rs:54–68` (resolve 15 s, page 20 s), slot cancellation (`slot.rs`), `close_details` / `close_file_diff` [code]. |
| m1 | Clean Mac without Command Line Tools | already in backlog | `clean-mac-install-check.md`. |
| m1 | Folder access asked again after unsigned rebuilds | file with signing (Task 10) | Fixed only by a stable signature. |
| m2 | Dev runs and the packaged app share `settings.json` | file (Task 10) | Still true: `npm run tauri dev` uses `com.diffwood.diffwood` like the release app; only `GITVIEW_OPEN` / `GITVIEW_SETTINGS_BASE` runs are kept apart [code: `tauri.conf.json:5`, `settings_file.rs:73`]. Changing where dev runs keep settings is the user's call. |
| m2 | Virtualized branch sidebar for tens of thousands of refs | file (Task 10) | 1 000-row limit stays [docs]. |
| m2 | Automatic refresh on file system changes | file (Task 10) | Not in the roadmap; an idea [docs]. |
| m2 | Shallow boundary, memory, refs, selection | done | Marked done in m3/m4 [docs]; `boundary` in `details.rs:84` [code]. |
| m2 | Keep the history scroll position over a refresh | file (Task 10) | Not done: `CommitTable.tsx:234–236` sets `scrollTop = 0` on each new `commitsSession`, and a refresh starts one (`history.ts:379–402`) [code+check; Codex msg-002]. M5b saved only the diff view. |
| m3 | WebContent memory | already in backlog | `webcontent-memory-grows-130mb-with-50k-commits.md`. |
| m3 | Resizable graph column and saved width | file (Task 10) | Not done in M6: the width is computed from the lane count (`columns.ts:26–49`) [code+check]. |
| m3 | Lane compaction | file (Task 10) | Idea; "all lanes" covers access [docs]. |
| m3 | Saved all-lanes state | done | `preferences.ts:11,101–108` [code+check]. |
| m4 | Parent selector, open in tab, `pathBytes`, saved widths and folders | done | M5a/M5b/M6 [code: `CommitView.tsx:97`, `preferences.ts:16–18`]. |
| m4 | Cache, long frame, time zone/signature/notes, file filter | in backlog | See the backlog table. |
| m5a | Image preview for binary files; LFS content | file (Task 10) | LFS needs a fetch or `git lfs`, against ADR-002: user decision. |
| m5a | "Hide whitespace" switch | file (Task 10) | Roadmap Open question 7 says "later" [docs]. |
| m5a | `.gitattributes` `diff=` drivers and `working-tree-encoding` | file (Task 10) | Two concerns. External `diff=` drivers and `textconv` run user-configured programs: they need read-only and timeout rules. `working-tree-encoding` converts on checkout; the committed blob is already in its stored (UTF-8) form, which is what the raw blob reader shows, so the missing behavior there is only a hint in the view, if any [docs: gitattributes; code: `file_diff.rs` raw blob reader; Codex msg-002]. |
| m5a | Deleted file shows one empty line on the other side | done | `gv-no-new` hides the fill in both modes (the shown editor in inline mode is `.editor.modified`) [code: `app.css:57–62`]. |
| m5a | Diff cache, timing test, memory growth | in backlog / Task 6 | See the backlog table. |
| m5a | To M5b: more tabs, dedupe, ⌘W, ⌘1…9, parent selector, editor limits, tab count, per-tab file/parent/scroll | done | `tabs.ts`, `TabBar.tsx`, `shortcuts.ts`, `ChangedFiles.tsx:107–111` (parent notice), `DiffViewer.tsx` saved views [code]. |
| m5a | To M6: saved diff mode, sidebar width, collapsed folders | done | `preferences.ts:16–18,38–46` [code+check]. |
| m5b | Filed items still open | see the backlog table | — |
| m5b | `diff-view-settings-not-saved.md` | done | Closed in M6 Task 2 (`d801464`, `git rm` in the step list of `m6-desktop.md:294`) [code: `preferences.ts`]. |
| m5b | `app-icon-git-logo-with-fork.md` | done | Closed in M6 Task 4 (`bc6104e`, icon picked by the user) [docs: git log]. |
| m5b | "Saving open tabs to disk is not planned" (kept in M6 Keep) | file (after Task 10, user's request) | `open-tabs-not-restored-after-restart.md`; a decision against for now, still a deferred idea [docs: `m5b-tabs.md:445`, `m6-desktop.md:33`]. |
| m6 | Atomic writes of `settings.json` | file (Task 10) | The store plugin writes in place; the plan says "ask the user for a backlog item" [docs]. |
| m6 | Developer ID signing and notarization | file (Task 10) | Needs an Apple Developer account (cost) [docs]. |
| m6 | Universal (Intel) build | file (Task 10) | Roadmap Open question 6: user decision [docs]. |
| m6 | Arranged `.dmg` window | file (Task 10) | Needs the Finder Automation permission for the terminal: the user's [docs]. |
| roadmap | Multiple windows; dark theme | file (Task 10) | Ideas outside the MVP [docs: `idea.md` §2, §11]. |
| roadmap | Signing; M4 items | see above | — |

## Design

- **Home in messages (Task 1).** A helper `display_path(&Path) -> String` in `src-tauri/src/git/repo.rs` (or a small `paths` module if a second caller appears) replaces a leading home folder with `~` (`$HOME`, same rule as `settings_file::home_dir`; only a whole path component: `/Users/ab` must not match `/Users/abc`). The path inside `with_detail(...)` and in logs stays full.
- **Permission text (Task 1).** "Diffwood has no permission to read ~/x. Allow access in System Settings → Privacy & Security → Files and Folders, then open it again." The exact last part follows the existing message style.
- **Fold notice (Task 3).** In `DiffArea`, when `result.key === key`, `!quitEarly` and `result.changes.length > FOLD_MAX_CHANGES`: `<Notice>Unchanged lines are not folded: this file has more than 1,000 changes.</Notice>` The number comes from the constant (formatted with `toLocaleString("en-US")`).
- **Inline added file (Task 4).** In `app.css`: the empty side of an added (`gv-no-old`) or deleted (`gv-no-new`) file shows no fill, no `−`/`+` sign, no line number and no overview mark, in both modes. For an added file in inline mode this covers the deleted view zone (`.view-zones .line-delete`) and its margin (`.inline-deleted-margin-view-zone`) in the modified editor. The empty line itself stays (its height is Monaco's). Safe because old line numbers are always in `.editor.original` and new ones in `.editor.modified`, and the empty side's model has only the one empty line [code+check: browser probe `tmp/probe-inline/`].
- **Cache rules (Tasks 5 and 6, both stores).** Only complete results enter a cache: details with `boundary` or the `lines_unavailable` note are not cached; a file diff with `state: "unavailable"` is not cached; errors and `cancelled` are never cached. This applies to the commit tab details cache too (one rule for the shared store). The budget counts all entries except the current key's ("budget plus the current result"). Trim runs on a hit, a miss, `clear()` (after the key is cleared, so an oversized entry goes) and after an insert. `dispose()` empties the cache. Insertion only after the alive/generation check. A `retry` drops the key's entry before it reads, so a failed retry cannot bring an old result back later.
- **Estimate.** `estimateBytes` gets a fixed entry cost (1 KB) and counts the metadata strings (author/committer names and emails, refs if present) and the hex byte paths (`pathBytes`, `oldPathBytes`), so an empty commit is never 0. Its scope stays "an estimate, not the JS heap".
- **Drawer cache (Task 5).** `createDetailsStore(root, details, { cache: { budget: DRAWER_CACHE_BUDGET } })` with `DRAWER_CACHE_BUDGET = 8 MB` estimated. No `retain` call: the budget is the only limit. A hit shows at once without the 50 ms delay.
- **File diff cache (Task 6).** The file diff store keeps complete `FileDiff` results by the existing key (`diffKey`: oid, base, encoded file key with byte-path identity) in a Map LRU under `FILE_DIFF_CACHE_BUDGET = 32 MB` estimated (2 × text length of both sides + 1 KB). `show` with a cached key sets `request` first (so Retry reads the requested file), then `{ key, diff, loading: false }`, stops the timer and an active read, like the details store. Memory: at most 32 MB estimated plus the shown diff [inferred].
- **Drawer filter (Task 7).** An input like the commit tab's ("Filter files", Escape blurs) above the drawer's file tree, only when the commit has files. Its text lives in `CommitDrawer` state (not `Files`, which unmounts during a read): it stays while stepping through commits and is cleared when the drawer closes, because `HistoryView` unmounts the drawer then [code+check: Codex msg-002, `HistoryView.tsx:72–84`]. Escape leaves the input without closing the drawer; arrow keys in the input do not step (`useHistoryKeys.ts` ignores them in text inputs). A filter with no match shows "No matching files".
- **Middle-click (Task 8).** A middle-button press and release on the same commit tab (also over its × button; `mouseleave` cancels the press) closes it with the same `close(id)` as the × button; `auxclick` is not used, so no double close can happen and macOS 13.3 WebKit is covered. `onMouseDown` with `button === 1` calls `preventDefault()` (no autoscroll, no focus change). The History tab ignores it.
- **Scroll restore (Task 9).** Outcome in the Task 9 steps. Time box: about one task of work. First reproduce with the dev tab harness (`src/views/commit/devTabs.ts`) in a browser; read `DiffViewer.tsx:220–233` (restore after the first diff, then both editors in the next frame). Working idea [inferred]: the content width of long lines is not known yet when `restoreViewState` sets `scrollLeft`, so it is clamped to 0. A fix must have a check that fails before it.

## Tasks

One task = one commit; each commit keeps the app working and the checks green. Review option B: Codex reviews after Tasks 3, 6, 9 and 10.

### [x] Task 1: Error messages show `~/` paths and say where to allow folder access

#### Steps:

1. [x] `display_path` helper (`settings_file::home_dir` made `pub`) and unit tests of its pure part `shown_path` (home prefix, home itself → `~`, whole component only, a path outside home, no home, home `/` or empty → full path).
2. [x] Use it in the user messages of `repo.rs`; keep full paths in `with_detail` and logs.
3. [x] Permission message names System Settings → Privacy & Security → Files and Folders.
4. [x] Update tests that match these messages (Rust; no frontend test matches the text [code+check: grep]).

#### Verification & Tests

- `cargo test` (new helper tests; `unreadable_folder_is_permission_denied` checks the new text).
- All validation commands.

### [x] Task 2: The locator timing test has room for a loaded machine

#### Steps:

1. [x] Child `sleep 30 &`, locator timeout 20 s, limit 10 s; comment says what the limit proves (the locator returns at the process exit, not at the pipe's end or the timeout).
2. [x] `git rm docs/backlog/locate-timing-test-flaky-under-load.md`.

#### Verification & Tests

- `cargo test git_with_a_background_child` alone, and the full `cargo test` with a parallel load (`yes > /dev/null` × CPU count for the run).

### [x] Task 3: A file with more than 1,000 changes says why it is not folded

#### Steps:

1. [x] Notice in `DiffArea` (Design → Fold notice).
2. [x] Tests in `CommitView.test.tsx` (fake Monaco): 1,000 changes → no notice; 1,001 → notice; quit early → only the quit-early notice; a new file clears it.
3. [x] Release notes: remove the limit line. `git rm docs/backlog/many-changes-file-not-folded-without-notice.md`.

#### Verification & Tests

- `npm test`, all validation commands.
- User check 1 (below): passed.

### [x] Task 4: Inline mode shows no red line for an added file

#### Steps:

1. [x] CSS rules (Design → Inline added file).
2. [x] Agent check in Chromium (Playwright) with a probe page (`tmp/probe-inline/`, real Monaco 0.58.0 and `app.css`), inline and split: added file in inline mode → no red fill and no `−` sign; a modified file in inline mode still shows its red removed lines (screenshot under `tmp/`).
3. [x] Release notes line removed. `git rm docs/backlog/inline-mode-added-file-shows-empty-removed-line.md`.

#### Verification & Tests

- All validation commands; screenshots `tmp/probe-inline/before.png`, `final-inline.png`, `final-split.png`; User check 2 (passed).

### [x] Task 5: The details drawer keeps recent commits

#### Steps:

1. [x] Drawer store with an 8 MB cache (`historyMount.ts`).
2. [x] Cache rules and estimate in `details.ts` (Design → Cache rules, Estimate).
3. [x] Tests in `details.test.ts`: show A, B, A → one read of A, `loading: false` at once; a failed read is not cached; a `boundary` or `lines_unavailable` result is not cached and the next show reads again and gets the complete result; an oversized result → `clear()` → show → read again; empty-details entries are evicted by the budget (estimate > 0); `retry` that fails after a cached success → later show reads again; a late result of an older key does not enter the cache. `dispose` empties the cache (`cache.clear()`), but no test sees it: a disposed store answers nothing. Each new rule was checked by removing it: one test fails per rule.
4. [x] `git rm docs/backlog/details-drawer-has-no-cache.md`.

#### Verification & Tests

- `npm test`, all validation commands.

### [x] Task 6: A tab switch shows the cached file diff

#### Steps:

1. [x] Cache in `fileDiff.ts` (Design → File diff cache), with `estimateDiffBytes`.
2. [x] Tests in `fileDiff.test.ts`: hit without a Git read; the same file with another parent is a miss; cached A interrupts pending B (B's read is closed); B's late result neither replaces A nor enters the cache; a delayed intent after `clear()` / `dispose()` starts no read; an `unavailable` diff is not cached and the next show gets the text; budget eviction keeps the current key; oversized → `clear()` → show reads again; errors and `cancelled` not cached; Retry after a cache hit reads the requested file; a failed retry after a cached success → later show reads again; `dispose` empties the cache (no test sees it: a disposed store answers nothing). The cache is on by default (`FileDiffOptions.cacheBudget` changes the budget). Each rule was checked by removing it: its test fails.
3. [x] Release notes: remove "A tab switch reads its file diff from Git again"; keep the scroll part until Task 9. `git rm docs/backlog/tab-switch-reads-the-file-again.md`.

#### Verification & Tests

- `npm test`, all validation commands.

### [x] Task 7: Filter for the changed files in the details drawer

#### Steps:

1. [x] Input and "No matching files" in `CommitDrawer.tsx` (Design → Drawer filter).
2. [x] Tests in `CommitDrawer.test.tsx`: typing filters rows; stepping to another commit (also through a loading state) keeps the text; closing the drawer clears it; Escape leaves the input and the drawer stays open; no match → the message.
3. [x] Release notes: drop "has no filter" from the drawer line. `git rm docs/backlog/drawer-has-no-file-filter.md`.

#### Verification & Tests

- `npm test`, all validation commands; User check 3 (passed). The "closing clears it" test renders the drawer under the same condition as `HistoryView` (`drawer` open); the field is not shown for a commit without files or a shallow boundary.

### [x] Task 8: Middle-click closes a commit tab

#### Steps:

1. [x] Handlers in `TabBar.tsx` (Design → Middle-click).
2. [x] Tests in `TabBar.test.tsx`: middle-click (mousedown + mouseup, button 1) closes an active tab and an inactive tab, and closes the tab when done over its × button, with one tab closed each time; on History nothing happens; a release without a press, a press that leaves the tab, and the left button close nothing; left click still activates; the middle press is `preventDefault`ed. A press and release must be on the same tab (`mouseleave` resets it). User check 4 covers the native event.
3. [x] Edit `tabs-no-reorder-or-bulk-close.md` (middle-click done; reorder and close others stay).

#### Verification & Tests

- `npm test`, all validation commands; User check 4 (passed).

### [x] Task 9: Horizontal scroll restore after a tab switch (investigation, time box)

#### Steps:

1. [x] Reproduce in a browser (Chromium, Playwright) with a probe page that mounts the real `DiffViewer` (`tmp/probe-scroll/`, local): split mode 0 of 20 bad; inline mode, deleted file 18 of 20 bad (scrollLeft 500 → 0), 3,000-line file 0 of 20.
2. [x] Cause: Monaco applies a restored `scrollLeft` at its next render and limits it to the widest rendered line; a deleted file in inline mode has only view zones. Fix: one frame after the second restore step, set each editor's saved `scrollLeft` again when the editor is below it. Probe after the fix: 0 of 20 bad in inline and in split. A test checks the extra frame (`CommitView.tabs.test.tsx`).
3. [x] A second case stays open: long lines outside the restored viewport (the width is unknown until they render). The backlog item is kept with the findings, narrowed to that case; the release notes line too.

#### Verification & Tests

- The probe before and after (above), all validation commands. Codex repeated the deleted-file probe after the fix (chat-000 msg-012): Chromium (installed Chrome) inline 0 of 10 and split 0 of 10 failed; WebKit (Playwright 1.58.2, WebKit 2248) inline 0 of 10 and split 0 of 10 failed (500 → 500). The off-screen long-line case was not repeated.

### [x] Task 10: Backlog files for deferred items that wait

#### Steps:

1. [x] One file each (format of `workflows:backlog`, `added: 2026-12-09`): `dev-runs-share-release-settings.md`, `history-scroll-resets-on-refresh.md`, `incomplete-details-not-refreshed.md`, `branch-sidebar-not-virtualized.md`, `no-automatic-refresh-on-repository-changes.md`, `graph-column-not-resizable.md`, `graph-lanes-not-compacted.md`, `binary-files-have-no-image-preview.md` (with LFS), `no-hide-whitespace-switch.md`, `gitattributes-diff-drivers-ignored.md`, `settings-file-not-written-atomically.md`, `app-not-signed-or-notarized.md` (with the folder access re-ask after rebuilds), `no-universal-intel-build.md`, `dmg-window-not-arranged.md`, `one-window-only.md`, `no-dark-theme.md`.
2. [x] Dedupe against existing files before each write (no overlap with the 8 open items: 14 minus the 6 closed; `history-scroll-resets-on-refresh.md` and `no-automatic-refresh-on-repository-changes.md` link each other's topic).

#### Verification & Tests

- `ls docs/backlog`; each file has `worth`, `added`, a title, and for `later` the unknown that settles it.

## User checks

1. [x] Open a commit with a file that has more than 1,000 changes (for example `tmp/fixtures/` large-diff fixture or any generated file): the notice shows under the diff header; a smaller file shows no notice.
2. [x] Inline and split mode, an added file and a deleted file: the empty side has no red or green fill, no `−`/`+` sign and no line number; a modified file still shows red removed lines with their numbers.
3. [x] History → select a commit with many files → type in "Filter files" in the drawer: the tree shows only matches; press Escape (the drawer stays open), then ↓: the next commit keeps the filter; closing the drawer clears it.
4. [x] Middle-click an active and an inactive commit tab: each closes. Middle-click History: nothing.

All four passed in the dev app (`npm run tauri dev`) on the test repository `tmp/user-checks-repo` (local, git-ignored). User, 2026-12-09.

## Decisions

- Filing backlog files and closing done items in this run: allowed by the user's request ("backlog items and deferred plan items"), so the autopilot rule "file only after the user agrees" does not apply. Agent, from the brief.

- Codex plan review round 1 (chat-000 msg-002), all accepted after checking them [code+check: `CommitTable.tsx:234–236`, `file_diff.rs:424–436`, `details.ts:47–50,169–175`, `tauri.conf.json:41`, `CommitView.tsx:305–315`]: history scroll over refresh is not done (backlog file); incomplete results are not cached; estimate with a fixed cost, trim on clear, empty on dispose; middle-click on `mouseup`, not `auxclick`; explicit race tests; per-item record of done deferred items; `.gitattributes` concerns split. Peer.

- `package-lock.json` kept version 0.1.0 after M6 set `package.json` to 1.0.0; `npm install` rewrote it. Committed alone as a `chore:` commit, no dependency change [code+check: `git diff package-lock.json`]. Agent.
- Task 2 evidence: the old test failed once in this session's first full `cargo test` (cold build); the new test passed 3 of 3 full runs with all CPUs busy (`yes` × CPU count) and fails with "Git did not answer in time" when `kill_group(pgid)` in `process.rs` is removed [code+check]. Agent.

- Task 4 covers both empty sides (added and deleted files) and the signs, numbers and overview marks too, not only the inline red line: hiding only the fill left an orphan `−` and number that looked broken in the probe. A 1 px edge line on the empty line stays (Monaco's line decoration). Agent.

- Codex batch 2 review (chat-000 msg-008), accepted [code+check: `file_diff.rs:386–398` reads the old blob by `oldPath`; probe test fails before the fix]: the file diff key (commit, parent, file key) does not name the old path, which can change for the same key when a partial clone later gives a rename. Fix: the store compares a request identity (commit, parent, path and old path, bytes when present) for the same-key return and for a cache hit; a mismatch reads again. The saved view state stays keyed by the file key: a returning tab restores the scroll position of the same file path over the new content (Monaco clamps it) [inferred]. Agent.

- Task 9: an attempt to skip the original editor's restore in inline mode did not help (the modified editor's own restore also ends at 0); reverted before the commit. The remaining case (long lines out of view) waits: its fix needs a pending offset that follows content width changes and user scrolls. Agent.

- A closed backlog item is deleted (`git rm`); there is no `docs/backlog/completed/` folder. A short-lived copy of the six closed items there (`7c8e36e`) was reverted. User, 2026-12-09.

- Audit after the work (user's request: every Deferred item of the completed plans and of this plan must be a backlog item unless done): each item is done in code or has a file in `docs/backlog/`; the one missing file was `open-tabs-not-restored-after-restart.md`, added. User, 2026-12-09.

## Deferred

- Incomplete details (`boundary`, `lines_unavailable`) are read again only when another commit is shown in the same store; a switch to History and back keeps them (`details.ts` `show` returns early for the same key) [code+check: CommitView test of the batch 2 fix]. Older behavior, not made worse by the caches. Filed in Task 10.

## Open questions

1. Drawer cache budget — recommended: 8 MB estimated for the inactive entries, plus the current result (a 100 000-file commit is ~20 MB estimated and is dropped when it stops being current; normal commits are a few KB) [inferred: `estimateBytes`]. Codex agrees (msg-002).
2. File diff cache budget — recommended: 32 MB estimated plus the current result; one side is at most `MAX_SIDE_BYTES` (8 MB), so one large pair can fill it [code: `file_diff.rs:84`]. Codex agrees (msg-002).
3. Drawer filter after a commit change — recommended: keep the text while stepping, clear on drawer close, because stepping with a filter is the reason to have it [inferred]. Codex agrees (msg-002).
