# Plan: GitView roadmap — phases and milestones

Status: in progress (M0–M5b done). Updated: 2026-12-08.

This is the top-level plan. Each milestone gets its own plan file (`docs/plans/mN-<slug>.md`) with tasks and steps when we start it. The tech details (commands, data shapes, libraries) go into those files.

## Validation Commands

- Mocks: open `docs/mocks/index.html` in a browser, or `npm start` (serves `docs/mocks` on port 3000).
- App (from M1): `npm run tauri dev`, `npm run lint`, `npm test`, `cargo test` (in `src-tauri/`), `cargo clippy`.

## Goal

Build a "lightweight, read-only Git repository explorer" for macOS with Tauri v2 + React: "a tab-based, read-only Git explorer with three screens and two types of tabs" (`docs/research/idea.md`). Each milestone ends with an app that runs and shows a new, usable piece.

## Keep

- Read-only. The app never runs a Git command that changes the repository, the index, or the working tree. Selecting a branch does not check it out.
- Three screens: Welcome, History, Commit. Two tab types: History (permanent) and Commit (one per commit, no duplicates).
- The active tab sets the sidebar contents and the main view.
- UI rules from `idea.md` §11: light theme, system font 13px, JetBrains Mono, 28px commit rows, 240px sidebar, 320px drawer, thin borders, no cards.

## Remove / Add

- Add `docs/mocks/index.html` — interactive HTML + Tailwind mock of all screens (done, M0).
- Add `package.json` with `npm start` for the mock server (M1 replaces it with the Tauri project scripts).
- Add the Tauri app: `src/` (React), `src-tauri/` (Rust), per milestones below.

## Design

Phases group milestones by what the user can do at the end.

| Phase | User can… | Milestones |
| --- | --- | --- |
| 0. Shape | see and click through the target UI | M0 |
| 1. Foundation | open a repository and switch between recent ones | M1 |
| 2. Browse history | see branches, commit history with graph, and commit details | M2, M3, M4 |
| 3. Inspect changes | open commits in tabs and read file diffs | M5a, M5b |
| 4. Ship | use it every day: shortcuts, saved layout, `.dmg` | M6 |

### M0 — UI mocks (done)

- Deliverable: `docs/mocks/index.html`. Presets for each screen state, real click / double-click / keyboard behaviour on sample data.
- Covers: welcome (+ not a repo, + last repo missing), repository menu, branch tree with search, history with graph and refs, commit drawer, commit tab (side by side, inline), merge parent selector, rename and delete files, loading skeleton, resizable panels.

### M1 — App shell and repository opening

Plan: [completed/m1-app-shell.md](completed/m1-app-shell.md).

- Scaffold Tauri v2 + React + TypeScript + Vite + Tailwind. Window with an overlay title bar (traffic lights + repository selector in one row, as in the mock).
- Find a usable `git` executable for a Finder launch (login-shell `PATH`, known install paths, version check). Clear errors for missing or unusable Git.
- Git runner with an isolated environment (no inherited `GIT_*`, `GIT_OPTIONAL_LOCKS=0`, `GIT_NO_LAZY_FETCH=1`).
- Welcome screen, `Choose folder…` with the Tauri dialog plugin, ⌘O.
- Rust: `open_repository` — check the folder, find the repository root (a subfolder opens its root), typed error codes (not a repository, dubious ownership, bare, permission, …).
- Recent repositories (max 10) and the last repository in Tauri Store. Reopen the last repository on start. Only a missing folder is removed from the list.
- Repository menu: open another, recent list, clear list. Empty History tab placeholder.
- Done when: I can open a repository, restart the app, and it opens the same repository again — also as a packaged `.app` started from Finder.

### M2 — Branches, commit list, refresh

- Rust: `get_repository_info` (HEAD), `get_branches` (local, remote-tracking, tags; full ref names; tags peeled to commits).
- Branch explorer: `/` makes folders, collapse/expand, search, HEAD indicator, selection that does not check out.
- **History session contract.** Selecting a ref starts a session: Rust resolves the ref once to a full commit OID. The session keeps the repository, that OID, the traversal options (`--topo-order`), and a page cursor. Every page request names its session; the frontend drops results from an old session (other repository or ref, or after refresh). The session does not follow a ref that moves; refresh starts a new session.
- Rust: `get_commits(session, cursor, limit)` with full parent OIDs. Start with 500 per page; measure page 1 and a deep page, latency and memory, on a 50k-commit fixture, then set the final value. If paging uses `--skip`, the deep-page time is the risk to measure.
- Process timeout and cancellation for long Git commands (a new session cancels the old one).
- Commit table (message, author, date, hash) with TanStack Virtual and "load more" on scroll.
- ⌘R / refresh button (`refresh_repository`): reload refs, start a new session for the selected ref.
- Tests: a ref moves between two pages, empty repository (unborn HEAD), detached HEAD, a merge whose parents are on different pages.
- Done when: I can select any branch and scroll its full history in a large repository (for example 50k commits) without a freeze, and refresh after a new commit.

### M3 — Commit graph and refs

- Adapt the mock algorithm to an incremental `layoutPage(commits, previousState) -> { rows, state }` (ADR-003):
  - keep parent OIDs that are not loaded yet as open lanes (the mock removes them, `docs/mocks/index.html:288`, so an edge to the next page disappears);
  - the state carries active lanes and the current width; a new history session resets it;
  - a parent that is missing (shallow clone, not in the repository) ends its lane with a "more history not available" mark, not with a lane that waits for the next page.
- Store compact rows (lane index + edge list), not a full lane array per row; measure memory on the 50k fixture.
- Tests: paged layout = whole-list layout for linear history, merges, shared parents, octopus merges, and page sizes 1, 2 and 500.
- SVG graph column, merge commits, refs column (local, remote, tag, HEAD labels).
- Done when: the graph for a repository with many merges is correct across page borders and scroll stays smooth.

### M4 — Commit details drawer

- **Comparison base**, shared with M5 so that the drawer and the diff tab agree: a normal commit vs its parent; a merge vs the selected parent (first parent by default); a root commit vs the empty tree. Every request whose result depends on it takes the parent.
- Rust: `get_commit_details(oid, parent)` — full message, author, date, parents, changed files: status (A, M, D, R, T), old and new path, old and new mode (symlink, submodule, file), line counts (`null` for binary, not 0). A commit with no changed files is valid.
- Diff commands use `--no-ext-diff --no-textconv` (ADR-002).
- Right drawer: open on click, close with ✕ or Esc, resize, copy hash, changed files tree, parent links.
- Keyboard ↑ ↓ in the commit list.
- Done when: I can step through commits with the keyboard and see the files of each one, including merges, root commits and renames.

### M5a — One commit view with a text diff

Plan: [completed/m5a-diff.md](completed/m5a-diff.md). Done 2026-12-08 on branch `m5a-diff`. Monaco and the style CSP: [ADR-004](../adr/004-monaco-and-style-csp.md).

- Commit tab for one commit: open by double-click on a commit, on a drawer file, or Enter. Changed files sidebar with filter; a click changes the diff.
- Rust: `get_file_diff(oid, parent, path)` — the path as M4 gives it (`pathBytes` hex for a name that is not UTF-8); old and new blob content as bytes, read with `cat-file` (no checkout filters). States: text, binary, too large, object not available (partial clone).
- Monaco diff editor, bundled locally (ESM + workers through Vite), no CDN. Check the packaged build offline under the app's CSP before M5b. Dispose models and workers when the view closes.
- Side by side and inline; syntax highlight; line numbers; next / previous change. Whitespace changes shown; line-ending-only changes shown as a notice row (exact Monaco options go into the M5a plan).
- Done when: I can open a commit and read the diff of each of its files, in the packaged app with no network.

### M5b — Commit tabs and saved view state

Plan: [completed/m5b-tabs.md](completed/m5b-tabs.md). Done 2026-12-08 on branch `m5b-tabs`.

- Tab manager (Zustand): History tab is permanent; one tab per commit (repository + full OID); activate an open tab instead of a duplicate; ⌘W, ⌘1…9.
- Merge commits: parent selector (comparison base from M4).
- Limits: maximum open tabs and file size for the editor; a message instead of a freeze. From M5a: a line-count or time limit (a 300 000-line file with 4 478 changes takes about 4 s to compute, the main thread stays responsive), and a final per-side limit (M5a lowered `MAX_SIDE_BYTES` to 8 MiB: a 9.9 MB pair had a 526–535 ms frame in the packaged app).
- From M5a: a heap check of the memory growth over many file loads (+121–157 MB over 190 loads in the packaged app; see the M5a plan, Decisions); more commit tabs, deduplication, ⌘W, ⌘1…9; per-tab saved file, parent and scroll.
- History tab keeps branch, selection, drawer and scroll position when I come back. Each commit tab keeps its file, parent and scroll.
- Done when: I can open three commits in tabs, switch between them, and every tab keeps its own selected file and scroll.

### M6 — Desktop polish and packaging

Plan: [completed/m6-desktop.md](completed/m6-desktop.md) (done 2026-12-09; the clean-Mac check is in the backlog).

- All keyboard shortcuts (see the mock key list).
- Saved preferences: panel widths, diff mode, collapsed folders (M5a keeps the diff mode for the app session).
- Product name, app icon, final bundle identifier (with a settings migration if the identifier changes).
- `.app` and `.dmg` build. Code signing and notarization are a separate decision; an unsigned build needs the "Open anyway" step, and the release notes must say so.
- Release notes state the Git prerequisite (Command Line Tools or Homebrew Git, version 2.39+).
- Done when: I can install the `.dmg` on a clean Mac (with and without Command Line Tools) and use the app or see the Git install message.

## Tasks

The task lists go into each milestone file when we start that milestone.

### [x] M0: UI mocks

#### Steps:

1. [x] Read `idea.md` and the screenshots in `docs/research/`.
2. [x] Build `docs/mocks/index.html` with sample data and presets.
3. [x] Check every preset and every commit renders with no errors (Node render check).

#### Verification & Tests

- Open `docs/mocks/index.html` and click through every preset.

### [x] M1: App shell and repository opening

See [completed/m1-app-shell.md](completed/m1-app-shell.md). Done 2026-12-07; user checks passed.

### [x] M2: Branches, commit list, refresh

See [completed/m2-history.md](completed/m2-history.md). Done 2026-12-07; user checks passed. Refresh is the history store's `refresh()` (`get_repository_info` + `get_branches` + a new session), not a `refresh_repository` command.

### [x] M3: Commit graph and refs

See [completed/m3-graph.md](completed/m3-graph.md). Done 2026-12-07 on branch `m3-graph`; Codex approved both review batches; user checks passed.

### [x] M4: Commit details drawer

See [completed/m4-details.md](completed/m4-details.md). Done 2026-12-08 on branch `m4-details`; Codex approved both review batches; user checks passed.

### [x] M5a: One commit view with a text diff

See [completed/m5a-diff.md](completed/m5a-diff.md). Done 2026-12-08 on branch `m5a-diff`; Codex approved both review batches; packaged checks and user checks passed; three gate misses accepted by the user (300 000 lines → M5b, memory heap check → M5b, main chunk +8.6 %).

### [x] M5b: Commit tabs and saved view state

See [completed/m5b-tabs.md](completed/m5b-tabs.md). Done 2026-12-08 on branch `m5b-tabs`; Codex approved both review batches and the fixes from the user checks; packaged checks and the Chromium heap check passed; user checks passed; the Safari heap result is inconclusive (conflicting node IDs in two exports), accepted by the user as a limit (backlog `safari-heap-check-inconclusive.md`). The M5b Deferred items are in `docs/backlog/`.

### [x] M6: Desktop polish and packaging

See [completed/m6-desktop.md](completed/m6-desktop.md). Done 2026-12-09 on branch `m6-desktop`: the app is Diffwood (`com.diffwood.diffwood`, 1.0.0), with saved preferences and window place, menu shortcuts and a shortcuts panel, its own icon, bundled third-party notices, and an ad-hoc signed `.app` and `.dmg` with release notes. Codex approved three review batches and their fixes; User checks 1–5 passed. The clean-Mac install check (User check 6, part of "Done when") is open: `docs/backlog/clean-mac-install-check.md`.

## Decisions

- Frontend language: TypeScript, not JavaScript. User, 2026-12-07. [ADR-001](../adr/001-typescript-frontend.md)
- Git access: Git command line from Rust, not `gix` / `git2`. User, 2026-12-07. [ADR-002](../adr/002-git-cli-backend.md)
- Commit graph layout: computed in the frontend, page by page. User, 2026-12-07. [ADR-003](../adr/003-graph-layout-in-frontend.md)
- Diff view: Monaco bundled locally, with `style-src-elem` / `style-src-attr` `'unsafe-inline'`. User, 2026-12-08. [ADR-004](../adr/004-monaco-and-style-csp.md)
- Codex review of roadmap, M1 plan and ADRs (chat-000 msg-002), applied by agent 2026-12-07: M1 Git isolation and error handling; M2 history session contract, timeouts, refresh moved from M6; M3 incremental `layoutPage`; M4 shared comparison base; M5 split into M5a/M5b; M6 Git prerequisite and unsigned build notes. Two claims checked by hand [code-trace+agent-check].
- Mock adds items that are not in `idea.md`. Each is a proposal, decided by agent, to confirm by user:
  - A **Tags** section in the branch explorer, and tag labels in the refs column [inferred: the refs column already shows tags].
  - A **"checked out" / "browse only"** label in the history header. It shows that a browse does not change the working tree [docs-trace: idea.md §3 "Important"].
  - **Parents** with links in the drawer, and an **Open in tab** button, because a double-click is hard to discover.
  - **Welcome: last repository missing** state with the recent list, for when the saved repository was moved.
  - A subfolder of a repository opens the **repository root** [docs-trace: idea.md §9 "resolve repository root"].
  - **Change counter** (`1 / 3`) next to ↑ ↓ in the diff header, and ⌥↑ / ⌥↓ shortcuts.
  - Author and hash columns hide when the drawer is open, as in screenshot 04 [docs-trace: 04.png].
  - A **Start of history** footer at the end of the list.

## Deferred

- Multiple windows, one repository per window: `idea.md` §2 says "one active repository per window". MVP uses one window.
- Dark theme: `idea.md` §11 says "Light initially".
- Code signing and notarization: wait for M6 and a decision about distribution.
- From M4: a details cache (stepping back reads Git again, ~20–50 ms); author time zone, signature status and notes in the drawer; a file filter in the drawer (the commit tab has one in M5a); the cause of one long frame (49–68 ms, release) when the drawer opens (see [completed/m4-details.md](completed/m4-details.md) Decisions).

## Open questions

1. ~~Product name~~ — decided: **Diffwood**, bundle identifier `com.diffwood.diffwood` (user answer "diffwood.com", 2026-12-08; see m6-desktop.md Decisions). "GitView" was a codename only [docs-trace: idea.md §1].
2. ~~JavaScript or TypeScript~~ — decided: TypeScript (ADR-001).
3. ~~Git CLI or a Rust library~~ — decided: Git CLI (ADR-002).
4. ~~Graph layout in the frontend or in Rust~~ — decided: frontend (ADR-003).
5. Monaco Editor for the diff — recommended: keep it, bundled locally; M5a checks it offline in the packaged app before the tab system is built [inferred; Codex agrees].
6. ~~Page size for `get_commits`~~ — decided by the M2 measurements: 500 (51 000 commits in 102 pages, about 33 ms between pages while scrolling; see completed/m2-history.md Decisions) [code-trace+agent-check].
7. Line endings and whitespace-only changes in the diff — recommended: show whitespace changes; show line-ending-only changes as a notice row; "hide whitespace" toggle later [inferred; Codex].
8. ~~Minimum macOS and Tailwind version~~ — decided by the user: Tailwind v4, macOS 13.3+ (M1 Decisions).
