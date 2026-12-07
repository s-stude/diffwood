# Plan: M2 — Branches, commit list, refresh

Status: done — all tasks done and reviewed (Codex chat-002 msg-005, msg-009); user checks passed (user 2026-12-07: "all goood."). Updated: 2026-12-07.

Part of [roadmap](../roadmap.md), phase 2 (Browse history). Mock: `docs/mocks/index.html`, presets "History", "History: other branch", "Branch search: no match", "Loading". Branch: `m2-history` (made from `m1-app-shell`, because M1 is not merged into `master` yet).

## Validation Commands

- `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`
- in `src-tauri/`: `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test`
- `cargo test --release -- --ignored history_50k --nocapture` (in `src-tauri/`) — builds the 50k-commit fixture in `tmp/fixtures/history-50k` once and prints page times (Task 3, Task 7)
- `npm run tauri dev` — run the app and check by hand

Every task runs all the commands that apply at that point.

## Goal

From roadmap M2: "Done when: I can select any branch and scroll its full history in a large repository (for example 50k commits) without a freeze, and refresh after a new commit." The History tab gets the branch explorer (local, remote-tracking, tags; folders by `/`; collapse; search; HEAD indicator; selection does not check out) and a commit table (message, author, date, hash) that loads pages while the user scrolls. ⌘R and the refresh button reload the refs and the selected history. The graph and refs columns are M3.

## Keep

- Read-only rule (ADR-002): only `rev-parse`, `symbolic-ref`, `show-ref`, `for-each-ref`, `log`; no write, no optional locks, no lazy fetch.
- Git runner isolation and `run` semantics from M1 (`src-tauri/src/git/runner.rs`).
- `open_repository` has no deadline: its first read can wait for the macOS access question, and the Opening screen has Cancel (M1 decision). New M2 commands get deadlines.
- App store rules (`src/app/store.ts`): request counter, settings queue, a key on the history view resets its state on a repository switch (M2 changes it to `${root}#${openedId}`, see App store guard).

## Remove / Add

- Rust add: `src-tauri/src/git/refs.rs` (`get_branches`), `src-tauri/src/git/history.rs` (sessions, `log` stream, record parser), `src-tauri/src/git/process.rs` `run_limited` (deadline + size limit, error on overflow). Commands `get_repository_info`, `get_branches`, `history_epoch`, `start_history`, `get_commits`, `close_history`. Error codes `git_timeout`, `output_too_large`, `ref_not_found`, `history_session_expired`, `history_busy`.
- Rust change: `lib.rs` kills every history process on `RunEvent::Exit`.
- Config change: strict `csp` in `tauri.conf.json`; `rust-version` in `Cargo.toml`.
- Frontend add: `src/app/history.ts` (history store, one per open repository), `src/services/refsTree.ts` (pure tree build + filter), `src/services/format.ts` (dates), `src/views/history/BranchExplorer.tsx`, `src/views/history/CommitTable.tsx`. npm package `@tanstack/react-virtual`.
- Frontend change: `HistoryView.tsx` (placeholder goes away), `AppShell.tsx` (refresh button on), `App.tsx` (⌘R), `services/git.ts` + `types.ts` (new wrappers and types), `store.ts` (`setRepositoryInfo` for refresh).

## Design

### Measurements before the plan (agent, Git 2.50.1, M-series Mac) [code-trace+agent-check]

Fixture made with `git fast-import`: 50 000 commits on `main`, a merge every 50 commits, no commit-graph file.

| Command | Time |
| --- | --- |
| `git log -z --topo-order --format=… main`, first 500 records | 0.17 s |
| same, all 50 000 records (5.6 MB) | 0.40 s |
| same with `--skip=45000 -n 500` | 0.17 s |
| first 500 records with a commit-graph file | 0.02 s |

Topo order was the same with and without a commit-graph file for this fixture and for a fixture with 400 merged branches (6 796 commits). One check is not a proof [inferred].

### History session: one streaming `git log` per session

Decision (agent; see Decisions): a session is **one** `git log` process whose stdout is read page by page. Not `--skip`: each `--skip` page walks the history again (a deep page costs about one full walk), and two processes can give a different order if the repository changes between pages (a commit-graph file written by `git maintenance`, replace refs). One process gives one consistent order, and a deep page costs only its own records.

#### Intents: request order across the window (Codex msg-005, finding 1)

Every `start_history` and `close_history` call carries an intent `(epoch, seq)` (Codex msg-009). Tauri does not promise that two async commands run in the order they were sent [inferred], and a call from a page that was reloaded can arrive late, so the rule compares intents, not the arrival order:

- **Epoch per page.** At page load (`App` start, also when no repository is open) the frontend awaits `history_epoch() -> number` once, before any history call. The backend returns the next value of its own counter (it starts at 1 in each app run, so no wall clock; Codex msg-007). This call has **no other effect**: a late `history_epoch` from a page that is gone cannot cancel anything. Then the page sends `close_history(epoch, 0)` to claim its epoch (it cancels the old page's work, also when the new page never shows history).
- **Sequence per page.** `seq` comes from a counter in the page, starting at 1 after the claim.
- The backend keeps `latest = (epoch, seq)` and at most one session in the slot. Intents compare by epoch first, then by sequence. So any call of an older page is lower than any call of the newer page, whatever its sequence.
- A call with `intent <= latest` changes nothing and returns `history_session_expired` (a late start or close of older work).
- A call with `intent > latest` sets `latest = intent` and kills the session in the slot **at once**, before any slow work. So a new intent cancels the old work also when the new target is unborn, fails to resolve, or has no session id yet.
- `start_history` publishes its process only if `latest` is still its own intent after the resolve and the spawn (checked under the slot lock). Else it kills its own process and returns `history_session_expired`.
- `close_history(epoch, seq)` with a new intent is "cancel everything older": page claim, view unmount, repository switch, a select of an unborn branch. It never closes a newer session.
- The session id is `{ epoch, seq }` of its start; `get_commits` takes both.
- **Pending starts are owned from the first moment** (Codex msg-007, finding 3). `start_history` puts its `Session` (state `Starting`) into the slot under the slot lock **before** the resolve, and cancels the session that was there. The resolve runs through `run_limited` with the session's cancel flag: a cancel kills the `rev-parse` process group. The spawn of `git log` happens under the session state lock: if the session is already cancelled, nothing is spawned; else the process group id is stored at once, so a cancel between spawn and publish kills it. "Publish" is only the state change `Starting → Running`. So a newer intent and app exit cancel a pending resolve and an unpublished log, not only the active session.

`start_history(epoch, seq, root, rev) -> { session: { epoch, seq }, oid: string }`

1. `rev` is a full ref name from `get_branches` or `HEAD`. Resolve once: `git rev-parse -q --verify --end-of-options <rev>^{commit}` (`run_limited`, 15 s). Exit 1 / missing → `ref_not_found` ("The branch … no longer exists. Refresh."). The frontend does not start a session for an unborn HEAD; it sends `close_history` with a new intent.
2. Spawn `git log -z --topo-order --no-show-signature --format=tformat:%H%x00%P%x00%aN%x00%at%x00%s <oid> --` in its own process group (`--no-show-signature`: `log.showSignature` would run GPG; `%aN` follows `.mailmap`, as the user's Git does; trailing `--` keeps the OID a revision). Codex checked: this format gave 50 000 complete five-field records on the fixture [code-trace+agent-check].

#### Session lifetime (finding 3)

Each session has one shared `Session { state: Mutex<Inner>, changed: Condvar, pgid }`. `Inner` holds the record queue (`VecDeque`), queued bytes, `position` (records handed out), `in_flight`, `cancelled`, and the end state: `Running | Ended | Failed(AppError)`.

- **Supervisor thread** owns the `Child`. It does not block in a reader join. It loops: `try_wait` on the child, and a short `wait_timeout` on the condvar for a reader failure or a cancel. On a reader failure (parse error, limit, read error) it sets `Failed` at once, `notify_all`, kills the process group and reaps the child. On a cancel it kills and reaps. After the child exits, it waits for the readers to reach end of stream (a killed group closes the pipes) with a limit of 1 s, then kills the group again (a descendant can hold a pipe) and joins them. Every path reaps the child (no zombie). It writes the end state: exit 0 and a complete last record → `Ended`; non-zero exit that we did not cause → `Failed(git_failed + stderr)`. A cut last record (`Failed(git_failed, "Git output ended in the middle of a commit")`) and a read error on stdout or stderr (`Failed(git_failed)`) are set by the reader at once, and the supervisor then stops the child (as in `run_limited`, never a short page that looks valid; Codex chat-002 msg-003). Then `notify_all`.
- **Stdout reader** parses records from a `BufReader` and pushes them under the mutex; it waits on the condvar while the queue is full **and** not cancelled. So a kill wakes a blocked producer (not possible with `sync_channel::send`). The stderr reader keeps the first 64 KB and drains the rest.
- **Cancel** (new intent, close, timeout, app exit): set `cancelled`, `notify_all`, `killpg(SIGKILL)`. It takes only the short state lock, never a lock that a waiting page holds. The page wait uses `Condvar::wait_timeout` on the same mutex, so it wakes too.
- **App exit** (`RunEvent::Exit`): set `shutting_down` under the slot lock (a later or pending start then publishes and spawns nothing), cancel the session in the slot (pending or running) and every retired session whose processes still run, and wait up to 1 s in total until all their processes (resolve and log) are reaped. The resolve process is spawned under the session state lock and its group is registered there, so a cancel kills it at once (Codex chat-002 msg-003).

`get_commits(session: { epoch, seq }, cursor, limit) -> { commits: Commit[], done: boolean }`

- One serialized operation under the state lock: the session must be the active one, `in_flight` false, `cursor == position`; then `in_flight = true`. Else: not active → `history_session_expired`; `in_flight` or wrong cursor → `history_busy` (the frontend sends one page request at a time, so this is a bug signal, shown as an error).
- **Takes records from the queue while it waits** (Codex msg-007, finding 1), so the reader always has room: the page returns when it holds `limit` records, or 4 MiB of records (a short page with `done: false`; a short page does not mean the end), or the end state is set, or the page deadline (20 s) passes. The page buffer is bounded by the same 4 MiB plus one record. The deadline covers records, the exit status and the stderr readers: at end of stdout the page also waits for `Ended`/`Failed`, not longer than the deadline.
- `limit` starts at 500 (max 2 000). `position += commits.len()`, `in_flight = false`.
- `done: true` only with `Ended` and an empty queue. An exact multiple of the page size gives a last empty page with `done: true`; an empty output gives one empty page with `done: true`.
- Any failure (timeout, `Failed`, a limit) makes the session **terminal**: it is cancelled, and every later call returns the same error. Part of the stream can be gone, so the UI's Retry starts a **new session from the top** (new intent), never the same cursor again.

#### Memory limits (finding 4)

- Per record: at most 64 KiB, NUL terminators included (the reader checks while it reads with `fill_buf`, before it copies more; no unlimited `read_until`). A longer record, or a field with no NUL terminator past the limit → terminal `output_too_large` ("A commit in this history is too large to show."). A field is never cut.
- Queue: at most 2 000 records **and** 8 MiB; the reader waits while adding the next record would pass either limit (a record larger than the byte limit is `output_too_large`, not a wait). A cancel drops the queue. The page takes records out as they come, so the two limits cannot block each other (valid 32 KiB records: the page returns at 4 MiB = 128 records, `done: false`).
- Task 7 measures the Git child RSS too: the queue limit bounds our buffer, not Git's own walk state.

```ts
export type Commit = { oid: string; parents: string[]; author: string; time: number; subject: string };
export type CommitPage = { commits: Commit[]; done: boolean };
export type SessionId = { epoch: number; seq: number };
export type HistorySession = { session: SessionId; oid: string };
```

Record parse: fields split on NUL, exactly 5 per record; `%H` must be 40 or 64 hex characters (SHA-256 repositories); parents split on space, each a full OID. Author and subject are display text: lossy UTF-8.

### Refs

`get_branches(root) -> Ref[]` with `git for-each-ref --format=%(refname)%00%(objecttype)%00%(objectname)%00%(*objecttype)%00%(*objectname)%00%(symref) refs/heads refs/remotes refs/tags`, through `run_limited` (15 s, 64 MiB, error on overflow, not a cut list). Ref names cannot hold a newline (check-ref-format), so lines split records [docs-trace].

```ts
export type RefKind = "local" | "remote" | "tag";
export type Ref = { full: string; name: string; kind: RefKind; target: string | null };
```

- `name` = full name without `refs/heads/`, `refs/remotes/`, `refs/tags/`.
- `target` = the commit OID: the object itself for a commit; the peeled object for an annotated tag. Git 2.50 peels a tag of a tag down to the commit in `%(*objectname)` [code-trace+agent-check: `t2 → t1 → commit` printed `commit`]. If `*objecttype` is still `tag` (older Git), resolve it with `rev-parse <oid>^{commit}` in one extra call. A tag of a tree or blob → `target: null`, shown but not selectable.
- Symbolic refs (`refs/remotes/origin/HEAD`) are left out.
- Order: Git's (by ref name); the tree sorts folders first, then names (mock `sortedChildren`).

`get_repository_info(root) -> RepositoryInfo` = the M1 `read_head` + name for a repository that is open already (no access-question wait any more), with a 15 s deadline.

### `run_limited`

`process.rs` gets `run_limited(cmd, timeout, max_bytes) -> Result<Captured, Limited>` with `Limited::Timeout | TooLarge | Io`. It shares the process-group code with `run_with_deadline` and returns an error when a stream is larger than `max_bytes` or a read fails, so a cut output never looks complete (Codex, msg-002). `Git::run_limited(dir, args)` maps them to `git_timeout`, `output_too_large`, `git_failed`.

### Frontend history store (`src/app/history.ts`)

One store per open repository, with injected deps like the app store, so tests use fakes.

**Owner and lifetime (Codex msg-005, finding 2).** `HistoryView` (keyed by `${root}#${openedId}`) makes the store in an effect, not in render, and calls `dispose()` in the cleanup. StrictMode runs setup → cleanup → setup (`src/main.tsx` uses StrictMode): the first store is disposed and the second is the live one. The effect registers the live store in a small app-level holder (`currentHistory`), and the cleanup unregisters it only if it is still the same store. The refresh button and ⌘R use the holder, so both reach the same live store.

**Generations.** The store has `alive` and one `generation` counter. `load`, `select`, `refresh`, `retry` and `dispose` each take the next generation. Every asynchronous step checks `alive && generation === mine` **before each state write** and stops if not. So:

- the newest action wins: a select during a refresh wins, and the refresh does not start its session after it; two refreshes → only the second writes; a new action also ends the refs load of the action it replaces (`loadingRefs`);
- a page request is used only if its session is still current; a session is **retired** as soon as an action asks for a newer intent (the backend cancels it then), so its late pages and errors are dropped silently and no new page is asked for, also while its list stays visible during a refresh (Codex chat-002 msg-007);
- a disposed store writes nothing (a slow load after unmount, a start during unmount).

**App store guard** (Codex msg-007, finding 2). `requestId` is not the lifetime of the open repository: it grows on every open attempt and on Cancel, also when the current repository stays (`src/app/store.ts:144`, `:181`) [code-trace+agent-check]. So the app store gets a separate `openedId` that grows only on a **successful** open (also a reopen of the same root). `AppShell` keys the history view by `${root}#${openedId}`, so a successful reopen makes a new history store. `setRepositoryInfo(info, openedId)` applies only when `openedId` is still the current one and `info.root === repository.root`. A failed or cancelled switch does not change `openedId`, so refresh of A still works after it; a late refresh of A after A → B or A → B → A does not write.

State: `refs`, `head` (from `RepositoryInfo`), `selected` (full ref name or `"HEAD"`), `session`, `commits`, `done`, `loading`, `error`, `query`, `collapsed: Set<string>`, `notice`.

- `load()`: `get_branches`, then select the default: the HEAD branch; detached → `"HEAD"`; unborn → `close_history` with a new intent, empty state "No commits yet on <branch>".
- `select(ref)`: new generation and new intent; clears `commits`; `start_history`; the first page.
- `loadMore()`: one request in flight; `cursor = commits.length`.
- `history_session_expired` is silent only for a stale request (old generation or old session). For the current session it is an error with Retry. `history_busy` is always an error.
- `retry()`: a new session for `selected` from the top.
- `refresh()`: new generation; `get_repository_info` → `setRepositoryInfo` (guarded); `get_branches`; if `selected` still exists (or is `"HEAD"` and HEAD is not unborn), start a new session for it; else select the HEAD branch and show "The branch … no longer exists." The old pages are dropped when the new session starts; until then the old list stays visible. Scroll goes to the top (M5b keeps view state).
- `dispose()`: `alive = false`, `close_history` with a new intent.

### Branch explorer

As in the mock: "Branches" title, search field, sections Local / Remote / Tags with counts, folders by `/`, chevrons, rows 24 px, selected row blue, green dot on the checked-out branch. Detached HEAD adds a first row in Local: "HEAD (detached at abc1234)". Search: case-insensitive substring of `name`; while a query is set, each section shows its matching refs as a flat list of full names with the match marked (a match can span a `/`; Codex chat-002 msg-007); "No branches match …" with "Clear search". Tags section starts collapsed (repositories can have thousands of tags; the sidebar is not virtualized in M2, see Deferred). A section shows at most 1 000 rows, folder rows included, and then "N more — refine the search" (N = refs not shown).

### Commit table

- Header (46 px): ref name, "checked out" when it is the HEAD branch, else "browse only"; right side "N commits" when done, "N+ commits" while more pages exist.
- Columns: Message (flex), Author 140 px, Date 112 px (96 px cut "Nov 15, 2023"; Task 6), Hash 84 px (7 chars, mono). Rows 28 px. Graph and Refs columns come in M3.
- Date: `Dec 7` in the current year, `Dec 7, 2019` before (the mock shows month and day only; old commits need the year). Title = full local date and time.
- `@tanstack/react-virtual`, overscan 20. When the last rendered row is within 100 rows of the end, not done, and no request in flight → `loadMore()`.
- States: loading skeleton (mock "Loading"), "No commits yet", error row with Retry, "Start of history" footer when done.
- Selecting a commit row (highlight only) is M4.

### Refresh

⌘R (prevent the WebView reload) and the title-bar button (enabled while a repository is open and the history store is not loading refs). Both call the history store `refresh()`.

## Tasks

One task = one commit; each commit keeps the app working and the checks green. Review batches (option B): Tasks 1–3, Tasks 4–6, then Task 7.

### [x] Task 1: Content Security Policy and minimum Rust version

#### Steps:

1. [x] `src-tauri/tauri.conf.json`: replace `"csp": null` with a strict policy: `default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; connect-src ipc: http://ipc.localhost`. Tauri adds its nonces and hashes to the bundled assets at build [docs-trace: tauri-skills docs/security/csp.md]. Add a `devCsp` only if the Vite dev server needs it (HMR websocket).
2. [x] `src-tauri/Cargo.toml`: `rust-version = "1.94"`: the locked `tauri-plugin-dialog` 2.9.0 declares 1.94 (the locked store 2.5.1 declares 1.90) [code-trace+agent-check: their `Cargo.toml:14`].
3. [x] Check that the app has no CSP errors in the console (`tauri dev`) and that the packaged `.app` opens a repository and shows fonts and icons.

#### Verification & Tests

- All validation commands pass; `npm run tauri build -- --bundles app` and a start of the `.app`.

### [x] Task 2: Bounded Git runs, refs and repository info (Rust)

#### Steps:

1. [x] `process.rs`: `run_limited` with size and read errors as errors; `run_with_deadline` keeps its probe behaviour.
2. [x] `runner.rs`: `Git::run_limited`; error codes `git_timeout`, `output_too_large` in `error.rs`.
3. [x] `refs.rs`: `get_branches` (parse, peel, skip symrefs, nested-tag fallback); `repo.rs`: `get_repository_info`.
4. [x] `commands.rs` + `lib.rs`: register both commands.
5. [x] Tests: local / remote / tags with full names; annotated tag peeled; tag of a tag; tag of a tree → `target: null`; `origin/HEAD` left out; branch with `/` and Unicode name; empty repository → no refs; `run_limited` timeout, overflow error (not a cut output), read of output larger than the pipe buffer.

#### Verification & Tests

- `cargo test`, `cargo clippy --all-targets -- -D warnings`, `cargo fmt --check`. No UI change.

### [x] Task 3: History sessions and `get_commits` (Rust)

#### Steps:

1. [x] `history.rs`: record parser with the 64 KiB record limit (pure, unit tests); intents and `latest`; `Session` with the state mutex, condvar, supervisor, stdout and stderr readers; `start_history`, `get_commits`, `close_history`.
2. [x] Error codes `ref_not_found`, `history_session_expired`, `history_busy`; `RunEvent::Exit` cancels the session and waits up to 1 s for its supervisor.
3. [x] Tests (fixtures in `tmp/rust-tests`):
   - linear history in pages of 2 = one `git log --topo-order` list;
   - a ref moves between two pages (new commit on the branch) → the session still lists the old history; a new session lists the new commit first;
   - unborn HEAD → `ref_not_found` for `HEAD` (the frontend does not call it, but the backend must not fail badly); detached HEAD → `HEAD` session works;
   - a merge whose second parent is on the next page: full parent OIDs on the merge row, the parent row comes later;
   - wrong cursor → `history_busy`; unknown session and replaced session → `history_session_expired`; a page that waits when its session is replaced wakes and returns `history_session_expired`;
   - `history_epoch()` has no side effect: a session stays active when it is called;
   - reload order: old page epoch 1 sends start `(1, 15)` late, after the new page claimed epoch 2 and started `(2, 1)` → `(1, 15)` is rejected and `(2, 1)` stays active; the same for a late close `(1, 15)`; a late `history_epoch()` of the old page after the new page's claim → the new session stays active;
   - valid 32 KiB subjects (fake Git script, 600 records): pages return at the 4 MiB budget with `done: false`, cursors add up to 600, the last page has `done: true`, no timeout;
   - cancel (newer intent) and app-exit shutdown while the resolve is held, and between spawn and publish (test hooks): nothing is published, every child is reaped;
   - a parse error while the child still runs and holds stderr → `Failed` with the parse error at once, not a page timeout;
   - two concurrent `get_commits` with the same cursor → one gets records, the other `history_busy`; the position moves once;
   - intents with a gated resolve (test hook that holds `rev-parse`): start A waits, start B finishes, then A finishes → A's process is killed, B stays active and gives pages; close with an old intent does not close B; pending A, close (unmount) with a newer intent, B starts, A finishes → only B is active;
   - fake Git scripts (`Git::new(<script>)`): a cut last record → `git_failed`; exit 1 → `git_failed` with stderr; hangs before output → `git_timeout` within the (short test) deadline; timeout after a partial page → error, session terminal, a later call gives the same error; stdout closed, then the child hangs → `git_timeout`, not a hang; a background descendant holds stderr → the page ends within the deadline; a 100 KiB subject → `output_too_large`; a field with no NUL terminator → `output_too_large` or `git_failed`, never a cut field;
   - cancel with a full queue and no consumer: the reader and the supervisor end, the child is reaped (no process left: `kill -0` on the pid fails);
   - empty output → one empty page with `done: true`; output of exactly 2 × page size → third page empty with `done: true`;
   - subject with non-UTF-8 bytes → lossy text, no error.
4. [x] `#[ignore]` test `history_50k`: build `tmp/fixtures/history-50k` with `fast-import` once; print the time of page 1, page 50 and the whole walk with page size 500.

#### Verification & Tests

- `cargo test`, clippy, fmt; `cargo test --release -- --ignored history_50k --nocapture` numbers go into Decisions.
- No `git` process is left after `cargo test` (`pgrep -fl "git log -z"` is empty).

— Review batch 1 (Codex): Tasks 1–3. —

### [x] Task 4: Frontend services and history store

#### Steps:

1. [x] `types.ts`: `Ref`, `Commit`, `CommitPage`, `HistorySession`, new error codes. `git.ts`: wrappers for the six commands.
2. [x] `src/app/history.ts` as in Design; `store.ts`: `openedId`, `setRepositoryInfo(info, openedId)`; `AppShell` key `${root}#${openedId}`.
3. [x] `src/app/currentHistory.ts` holder (register / unregister only the same store).
4. [x] Tests with gated (slow) fakes: default selection (branch, detached, unborn); two selects that finish in reverse order (only the newer writes); `loadMore` called twice gives one request; a page of an old session after a select is dropped; `history_session_expired` silent for a stale request, shown with Retry for the current session; Retry starts a new session from the top; refresh keeps the selection, falls back when the ref is gone, updates HEAD; two refreshes (only the second writes); select during refresh (the select wins, the refresh starts no session); slow load finishing after a refresh; refresh of A finishing after the user opened B, and after A → B → A (no write); failed switch → refresh A works; cancelled switch → refresh A works; successful reopen of A → new history store, the old store's refresh does not write; dispose during a pending start (no write, close sent with a newer intent); StrictMode setup → cleanup → setup (one live store in the holder, the first disposed); no history call is sent before `history_epoch()` returns and the claim `close_history(epoch, 0)` is sent; `seq` only grows within the page.

#### Verification & Tests

- All validation commands pass. No visible UI change yet (the store is not used by a view).

### [x] Task 5: Branch explorer

#### Steps:

1. [x] `refsTree.ts`: build the tree from refs, sort folders first, filter by query, limit rows; unit tests (folders, `origin/feat/x`, a branch `a` next to a folder `a/b`, search, limit).
2. [x] `BranchExplorer.tsx` per Design; selecting a row calls `select()`; collapse state in the history store.
3. [x] `HistoryView.tsx`: sidebar uses it; main area shows the selected ref name and session state until Task 6.
4. [x] Component tests (happy-dom): sections and counts, collapse, search with no match + clear, HEAD dot, detached row, a tag with `target: null` is not selectable.

#### Verification & Tests

- All validation commands pass. Run the app on this repository: compare the sidebar with the mock preset "History".

### [x] Task 6: Commit table with paging

#### Steps:

1. [x] `npm install @tanstack/react-virtual`.
2. [x] `format.ts` (date rule) + tests.
3. [x] `CommitTable.tsx`: header, columns, virtual rows, load more, states, "Start of history".
4. [x] Component tests: rows render from the store, the footer shows when done, Retry calls the store, the "N+" count.

#### Verification & Tests

- All validation commands pass. Run the app on `tmp/fixtures/history-50k`: scroll to the end; the list never freezes; "Start of history" at the end.

— Review batch 2 (Codex): Tasks 4–6. —

### [x] Task 7: Refresh, measurements, page size

#### Steps:

1. [x] Refresh button on; ⌘R in `App.tsx` with `preventDefault`.
2. [x] Measure in the dev app on `tmp/fixtures/history-50k`: time to the first page, time per page while scrolling, memory (`ps -o rss` of the app and its WebContent process) after all 50k are loaded. Set the final page size and write the numbers into Decisions.
3. [x] Check the refresh path through the debug timer (`GITVIEW_DEV_REFRESH`): a new fixture commit appears first; deleting the selected branch produces the fallback and notice. Actual ⌘R and button input remain in the user checks below.
4. [x] Roadmap: M2 status.

#### Verification & Tests

- All validation commands pass, manual checks above.
- Packaged `.app` (`npm run tauri build -- --bundles app`): open `tmp/fixtures/history-50k`, scroll the commit table and the branch list; no CSP errors (the virtual rows set inline styles from script).
- User checks:
  - [x] Select several branches, remote branches and a tag; scroll a long history to the end; the working tree does not change (`git status` the same before and after).
  - [x] Make a commit in a terminal, press ⌘R (and the button) → it shows.
  - [x] Packaged `.app` (`src-tauri/target/release/bundle/macos/GitView.app`): open `tmp/fixtures/history-50k` with the repository menu, scroll the commit table to "Start of history" and the branch list; nothing freezes, rows stay in place.

— Review batch 3 (Codex): Task 7. —

## Decisions

- User checks of Task 7 passed (branches, remote branch and tag selection with an unchanged working tree; ⌘R and the refresh button after a terminal commit; packaged 50k scroll). User, 2026-12-07: "all goood."
- Codex batch 2 review (chat-002 msg-007), accepted by agent; each finding has a test that failed first: (Major) an old page that expired during a refresh wrote its error into the live store and blocked paging → sessions are retired when a newer intent is asked for; (Major) a select during a refresh left `loadingRefs` true → every new action ends the refs load it replaces; (Major) the epoch was claimed only at the first history action → `App` claims it at start (`claimHistoryEpoch`); (Major) folder rows did not count against the 1 000-row limit → they do; (Major) `npm test` exited 1 with 8 unhandled rejections (the `invoke` mock returned no Promise for the debug calls) → the mock returns a Promise and the debug wrappers `await` inside `try`; (Minor) an epoch failure left a loading state without error → error with Retry; (Minor) a match across `/` was not marked → search results are a flat list of full names. My earlier "tests green" claims since Task 6 counted assertions, not the exit code; the checks now read exit codes.
- Task 7 measurements (dev build, `tmp/fixtures/history-50k`, autoscroll to the end) [code-trace+agent-check]: first page 643–701 ms after page load; 101 page gaps, average 33–34 ms, max 37–53 ms; longest frame gap 30–33 ms (no freeze). RSS with 51 000 commits loaded: app (Rust) 107 MB, WebContent 319 MB; baseline with a 3-commit repository: 96 MB and 105 MB, so about +11 MB in Rust and +214 MB in WebContent (dev build). Git's own peak for the full walk (`/usr/bin/time -l git log … main`): 42 MB, 0.24 s. Final page size: **500** (the gaps are short, a larger page saves little). Agent.
- Task 7 refresh check in `tauri dev` (`tmp/fixtures/refresh-check`, debug-only `GITVIEW_DEV_REFRESH=3` instead of key input): a commit made in a terminal showed first after the next refresh; after `git switch main && git branch -D feature` the app fell back to `main`, moved the HEAD dot and showed "The branch feature no longer exists." [code-trace+agent-check: screenshots `tmp/t7-r*.png`]. ⌘R and the button are covered by unit tests (`shortcuts.test.ts`, `RefreshButton.test.tsx`) and the user checks.
- Found in the Task 7 check and fixed (agent): during a refresh, `open()` set `done: false` while the old list was still shown, so the header showed "N+" and the footer vanished until the new first page; now `done` changes only with the new first page. A refresh also clears an old notice, and the load-more effect also runs on a new list. Both new tests fail on the old code.
- Packaged `.app` check (release build, strict CSP): the app reopened this repository; virtual rows stand in place (their `transform` comes from script), fonts and icons show, refresh button on; started with `GITVIEW_OPEN` and `GITVIEW_AUTOSCROLL` set, the release build ignored them [code-trace+agent-check: `tmp/t7-rel.png`]. The packaged app cannot open the 50k fixture without the folder dialog, so scrolling it in the packaged app is a user check. Agent.
- ⌘R and ⇧⌘R are always blocked from the WebView; only ⌘R without repeat refreshes, and only while the history store does not load refs. Agent.
- Task 6 check in `tauri dev` on `tmp/fixtures/history-50k` with the debug-only autoscroll: 51 000 commits to "Start of history"; first page 643 ms after page load (dev build, includes Vite page load and app start); 101 page gaps, average 34.0 ms, max 53.0 ms; longest frame gap 30.0 ms, so no freeze; no `git log` process left after the end [code-trace+agent-check: dev log line, screenshots `tmp/t6-50k*.png`]. Agent.
- Debug-only start options (agent, Task 6): `GITVIEW_OPEN=<path>` opens that repository at start and never loads or saves settings (the user's `settings.json` stays untouched; dev and packaged share it, see Deferred); `GITVIEW_AUTOSCROLL=1` scrolls the commit table to the end on every frame and prints timings to the dev log through `dev_log`. Both commands return nothing in release builds (`cfg!(debug_assertions)`). Reason: the agent cannot drive the native folder dialog or input events without a macOS accessibility permission, and must not change user data. Reverse: remove `dev_open_path`, `dev_autoscroll`, `dev_log` and `devAutoScroll.ts`.
- Correction: the earlier "no `git log -z` process left" checks (Task 3, fix commit) used the pattern `git log -z`, which does not match real Git (`git -C <dir> log -z …`); they were valid only for the fake scripts. Rechecked with `log -z --topo-order` after `cargo test` and after the 50k app run: none left [code-trace+agent-check]. Agent.
- TanStack Virtual: the React-hooks lint rule `incompatible-library` is disabled on the one `useVirtualizer` line (the React Compiler cannot memoize its functions; the table re-renders on scroll anyway). Agent.
- Task 5 details (agent): sections without refs show with count 0 when no search is set (as in the mock); tags use a tag icon (the mock uses the branch icon for all rows); a ref with `target: null` is a disabled row with a hint; the detached-HEAD row shows only without a search. Checked in `tauri dev` on this repository against the mock preset "History" (screenshot `tmp/t5-dev.png`) [code-trace+agent-check].
- Codex batch 1 review (chat-002 msg-003), accepted by agent; each finding reproduced with a failing test first: (Major) shutdown returned while a resolve child still ran, and replaced sessions were not waited for → the resolve is spawned under the session lock with its group registered (`collect_limited`), retired sessions stay in the slot until reaped, shutdown cancels and waits for all of them within 1 s; (Major) a stderr read error counted as EOF → it is `git_failed`; (Minor) a known cut record waited for the page deadline → it fails at once; (Minor) queue and record limits could be passed by one record or by the NUL bytes → exact limits with boundary tests. Design text updated. The spawn-lock comment now says it covers only spawns through `process::spawn` (Codex). Also: a cancel drops the record queue (agent).
- Test fixtures: fake-Git scripts and their data paths use `$dir` (the `-C` folder), so the script text is the same in every run and the cache in `tmp/rust-tests/fakes` stops growing (it grew by 13 scripts per run, which made the M1 locate timing test fail again). Agent.
- Task 4 details (agent): page intents live in `src/services/intents.ts` (the first `next()` awaits `history_epoch()` and the claim `close_history(epoch, 0)`; a failed epoch call is asked again); `useHistoryStore` (`src/app/historyMount.ts`) makes the store in an effect and the view reads the live store from the `currentHistory` holder (no `setState` in an effect), and uses it only when its `root` and `openedId` match; a page writes only while its session object is the current one (a refresh keeps the old list until the new session's first page, then replaces it); `select` of the ref that is already shown without an error does nothing; Tags start collapsed (`collapsed` = `{"tags"}`). Mutation checks: without the generation check after `startHistory`, or without the `openedId` guard, the order tests fail [code-trace+agent-check].
- `history_50k` (release build, `tmp/fixtures/history-50k`: 51 000 commits, a merge every 50, no commit-graph file), three runs: start (resolve + spawn) about 90 ms; page 1 (500) 164–170 ms; page 50 0.55–0.58 ms; whole walk 103 pages in 0.345–0.349 s [code-trace+agent-check]. Agent.
- Process-wide spawn lock (`process::spawn`), added in Task 3: Rust std on macOS makes a pipe with `pipe()` and sets `FD_CLOEXEC` in a second step, and its `posix_spawn` path does not use `POSIX_SPAWN_CLOEXEC_DEFAULT` [code-trace: `std/src/sys/pipe/unix.rs:34-39`, `std/src/sys/process/unix/unix.rs:456`]. A child that another thread spawns between the two steps inherits the pipe; a long `git log` could then hold the pipe of a concurrent `for-each-ref` open, and `run_limited` would report a timeout [inferred]. The lock is held only during `spawn`, never during a wait (`Git::run` is now spawn + `wait_with_output`, so `open_repository` still waits for the access question without the lock). Not seen in a test; it is a cheap guard. Agent.
- macOS checks a new executable on its first start, one at a time (40 new scripts: 6.81 s; the same 40 again: 0.19 s) [code-trace+agent-check]. The many new fake-Git scripts of the history tests made the M1 test `git_with_a_background_child_holding_stdout_is_found_in_time` take 2.2–2.7 s (limit 2 s). The history tests now keep fake scripts by content in `tmp/rust-tests/fakes` and reuse them, so a rerun creates no new executables. The first run after a clean `tmp/` can still be slow for that one test. Agent.
- Task 3 details (agent): `run_limited` got a cancel flag (`run_cancellable`, `Limited::Cancelled`), used for the resolve; `Git::limited_error` maps the other variants; the record size for the byte budgets is the field bytes plus 5 NULs; test builds keep a list of every session and its child pid, so each test checks that every spawned child is reaped (`kill(pid, 0)` fails).
- Task 2 details (agent): `run_limited` applies `max_bytes` to stdout and to stderr (both are errors on overflow, as the Design says "a stream"); a ref name that is not valid UTF-8 is left out of `get_branches`, because it cannot go to the UI and back without change [inferred]; `read_head` takes a run function, so `open_repository` keeps `run` without a deadline and `get_repository_info` uses `run_limited` with one 15 s deadline for all its reads; `Git::run_ok` had no caller left and was removed; Git fixture helpers moved from `repo.rs` tests to `test_support.rs` (shared by refs and history tests).
- No `devCsp`. Tauri does not apply the CSP to the Vite dev server page: an inline-script probe in `index.html` ran in `tauri dev` [code-trace+agent-check]. In the packaged `.app` the CSP applies: a probe script from `index.html` (hashed by Tauri at build) ran, and an inline script that it injected at run time was blocked; styles set from script (`style.cssText`), the icon font and IPC worked [code-trace+agent-check: screenshots `tmp/t1-*.png`]. So every CSP check (Task 7) runs on the packaged `.app`, not in dev. Agent.
- Plan approved by the user for implementation in autopilot, review option B, in a new session (2026-12-07). The three open questions take the recommended answers; the user did not change them. User.
- Codex third review (chat-001 msg-009), one Major accepted by agent: a single counter with `history_base()` could not reject a late call of the old page with a higher number; replaced by `(epoch, seq)` intents, `history_epoch()` without side effects and an explicit claim. Stale `key={root}` text fixed.
- Codex second review (chat-001 msg-007), three Major findings and one Minor accepted by agent and applied: the page takes records while it waits and has a 4 MiB budget (short page, `done: false`); `openedId` instead of `requestId` for the history store lifetime and the refresh guard; pending starts are in the slot before the resolve, with cancel of `rev-parse` and of an unpublished log, and `shutting_down` on exit; the supervisor does not block in reader joins; intents do not use the wall clock. `requestId` claims checked [code-trace+agent-check].
- Codex plan review (chat-001 msg-005), four Major findings accepted by agent and applied: window-wide intents so an older start cannot kill a newer session; generations and an app-store guard for every async write (load, select, refresh, dispose; StrictMode); a session supervisor that owns and reaps the child, a condvar queue that a cancel wakes, one serialized cursor check, terminal sessions with Retry from the top; byte limits per record and per queue. Minor: shallow boundary moved to M3 in Deferred; `rust-version` source corrected. Claims checked: `src/main.tsx` uses StrictMode, `App.tsx:43` chooses the screen from `repository`, plugin `rust-version` values [code-trace+agent-check].
- Strict CSP now (Task 1), so that M5 (Monaco) is built against it; `rust-version = "1.94"`. From the previous session's check of M1 against the refreshed Tauri docs (`"csp": null` at `src-tauri/tauri.conf.json:31` [code-trace+agent-check]; rustc 1.98.1 here). Agent.
- Branch `m2-history` from `m1-app-shell`; merging M1 into `master` waits for the user. Agent.
- Paging with one streaming `git log` per session, not `--skip` (see Design). Agent; measurements [code-trace+agent-check].
- New Git calls get deadlines; `open_repository` keeps none (macOS access question, M1). Agent.
- Output that is larger than the limit or cut by a read error is an error, never a short valid result. Codex msg-002, accepted by agent.
- Author name with `.mailmap` (`%aN`), matching the user's Git (ADR-002). Agent.
- One active history session per window; a new one kills the old process. Agent.
- Tags section collapsed at the start; more than 1 000 rows per section are cut with a hint. Agent.
- Date column shows the year for commits from earlier years (the mock shows month and day only). Agent.

## Deferred

- Shallow boundary for M3: Git treats a shallow commit as a root [docs-trace: git-scm.com/docs/shallow], so the M2 `Commit` payload cannot tell a real root from a shallow boundary. ADR-003's "more history not available" mark needs a payload extension in M3 (for example `boundary: true` from the shallow file, read with `git rev-parse --git-path shallow`). Codex msg-005. → Done in M3 Task 1 ([m3-graph.md](../m3-graph.md)).
- Dev runs and the packaged `.app` share `~/Library/Application Support/dev.gitview.app/settings.json`. `app.appDirectoriesOverride` or a separate dev identifier keeps them apart [docs-trace: tauri-skills docs/reference/config.md]. Waits for M6, where the final identifier is chosen.
- Virtualized branch sidebar for repositories with tens of thousands of refs: the 1 000-row limit covers M2.
- Refs column and graph: M3. Commit selection, drawer and ↑ ↓: M4.
- Keep scroll position over a refresh: M5b (view state).
- Automatic refresh on file system changes: not in the roadmap.
- WebContent memory with 51 000 commits is about +214 MB (dev build, measured in Task 7). The page list is copied on every page (`[...commits, ...page]`) and each commit keeps five strings. M3 stores compact graph rows anyway (roadmap M3); a chunked list and a release-build measurement belong there. → Done in M3 Tasks 3 and 6 ([m3-graph.md](../m3-graph.md), Decisions).

## Open questions

1. Is a streaming session (one long `git log` process per selected ref) acceptable instead of `--skip` pages? — recommended: yes, because the order stays consistent and a deep page costs nothing extra; the measured `--skip` cost is small on 50k commits, so `--skip` stays the fallback if the stream causes problems [code-trace+agent-check].
2. Tags in the explorer collapsed by default? — recommended: yes, because large repositories have thousands of tags and the M2 sidebar is not virtualized [inferred].
3. Page size — recommended: 500, final value from the Task 7 measurements [inferred].
