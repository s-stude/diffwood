# Plan: M3 — Commit graph and refs

Status: in progress — approved by Codex (chat-003 msg-006) and the user (2026-12-07); Tasks 1–6 done; Codex approved both review batches and their fixes (chat-004 msg-005, msg-011); waits for the two user checks of Task 6 and the user's decision on the "smooth" criterion (Decisions). Updated: 2026-12-07.

Part of [roadmap](roadmap.md), phase 2 (Browse history). Mock: `docs/mocks/index.html` (`layout()`, `graphSvg()`, `refBadge()`, `historyMainHtml()`), presets "History" and "History: other branch". Layout contract: [ADR-003](../adr/003-graph-layout-in-frontend.md). Branch: `m3-graph` (made from `m2-history`; M1 and M2 are not merged into `master` yet).

## Validation Commands

- `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`
- in `src-tauri/`: `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test`
- `cargo test --release -- --ignored graph_wide --nocapture` (in `src-tauri/`) — builds the wide fixture `tmp/fixtures/graph-wide` once (Task 6)
- `npm run bench:graph` — opt-in layout check and memory numbers on the fixtures (Task 2, Task 6)
- `npm run tauri dev` — run the app and check by hand

Every task runs all the commands that apply at that point. A command passes only on **exit code 0** (`echo $?`), never on a count in its output (M2 lesson).

## Goal

From roadmap M3: "Adapt the mock algorithm to an incremental `layoutPage(commits, previousState) -> { rows, state }` (ADR-003)", keep parents that are not loaded yet as open lanes, end the lane of a missing parent (shallow clone) with a "more history not available" mark, "store compact rows (lane index + edge list) … measure memory on the 50k fixture", "SVG graph column, merge commits, refs column (local, remote, tag, HEAD labels)". "Done when: the graph for a repository with many merges is correct across page borders and scroll stays smooth."

## Keep

- Read-only rule (ADR-002). M3 adds one read-only option to an existing command: `rev-parse --git-path shallow` (in the same call as the resolve). The app reads the shallow file itself; no other new Git command.
- History session contract, intents, limits, page size 500 and the `get_commits` page rules from M2 (`docs/plans/completed/m2-history.md`).
- History store generations, retired sessions and the "keep the old list until the new first page" refresh rule.
- Commit table: 28 px rows, TanStack Virtual, overscan 20, load-more 100 rows ahead, the states (skeleton, empty, error with Retry, footer).
- Strict CSP from M2 Task 1. Styles only through React (CSSOM) and SVG presentation attributes; no style attributes in HTML strings.

## Remove / Add

- Rust change: `history.rs` — the resolve call also prints the shallow-file path; the session reads the shallow file once; `Commit` gets `boundary` (serialized only when true); the reader checks the shallow file identity at each parentless commit; new error code `history_changed`.
- Rust add (test only): `#[ignore]` test `graph_wide` that builds `tmp/fixtures/graph-wide` with `fast-import`.
- Rust change: Cargo feature `dev-options` (off by default): the debug-only start options also work in a release build made with it (measurement only, Task 6).
- Frontend add: `src/graph/layout.ts` (`layoutPage`, `LayoutState`), `src/graph/rows.ts` (`GraphRows`, compact append-only store, `rowAt`), `src/graph/check.ts` (test helper: graph validator), `src/graph/synthetic.ts` (test helper: random histories in topo order), `src/views/history/GraphCell.tsx`, `src/views/history/RefBadges.tsx`, `src/views/history/columns.ts` (`columnsFor`), `src/services/refsAt.ts`.
- Frontend change: `types.ts` (`Commit.boundary?`), `src/app/history.ts` (chunked commit list + graph per session), `CommitTable.tsx` (Graph and Refs columns, column hiding by `columnsFor` + ResizeObserver, all-lanes toggle, shallow footer), `devAutoScroll.ts` (sweep mode).
- npm script `bench:graph` (Vitest file that runs only with `GITVIEW_BENCH=1`).
- Remove: nothing.

## Design

### Research before the plan (agent, Git 2.50.1, M-series Mac)

**Shallow boundary.** In a `--depth 2` clone, `git log -z --topo-order --format=%H%x00%P…` prints an **empty** `%P` for the two boundary commits, while `git cat-file -p` shows one `parent` line for each; the shallow file (`.git/shallow`) lists exactly those two OIDs [code-trace+agent-check: `tmp/m3-probe/shallow`]. So the M2 payload cannot tell a boundary from a root, as M2 Deferred says. `git rev-parse --git-path shallow -q --verify --end-of-options <rev>^{commit}` prints the path on line 1 and the OID on line 2 (exit 1 and only the path for a missing ref) [code-trace+agent-check]. The path is relative to the `-C` folder (`.git/shallow`), and absolute to the common directory from a linked worktree [code-trace+agent-check: `tmp/m3-probe/wt`]. After `git fetch --deepen=1` the file lists the new boundary and the old boundary commits show their parents [code-trace+agent-check]. Partial clones open only with Git 2.45+ and `GIT_NO_LAZY_FETCH=1` (M1); their commits are present, so a missing parent in M3 means a shallow boundary [code-trace: `repo.rs:63`, `runner.rs:81`] [inferred for filters other than `blob:none`].

**Graph width.** A prototype of the mock algorithm without the `inList` filter, run over `git log --topo-order` (`tmp/m3-probe/layout.mjs`) [code-trace+agent-check]:

| History | Commits | Layout time (Node) | Max lanes | Avg lanes | Nodes in lane ≥ 16 |
| --- | --- | --- | --- | --- | --- |
| `tmp/fixtures/history-50k` | 51 000 | 10 ms | 2 | 1.1 | 0 % |
| `tmp/m2-probe/wide` (400 merged branches) | 6 796 | 4 ms | 2 | 2.0 | 0 % |
| local clone of a public project, 11 341 merges | 35 751 | 51 ms | 130 | 45.4 | 26.2 % |
| local clone of a public project, 7 003 merges | 21 699 | 26 ms | 72 | 32.5 | 16.8 % |
| local clone of jest | 7 321 | 4 ms | 15 | 1.5 | 0 % |

With "a first parent that already has a lane joins that lane" (below), the first real history goes to max 110 lanes, avg 44.3, and 17 % fewer lane cells [code-trace+agent-check: `layout2.mjs`, `SHARE=1`]. So: the M2 fixtures are narrow and do not test width; real merge-heavy histories have tens of parallel lanes, so the column needs a cap (Decisions, Open question 1), and M3 needs a wide fixture (Task 6).

**Memory.** In Node (V8), 51 000 commits parsed from 102 JSON pages and kept with `[...commits, ...page]` use 14.0 MB of heap after GC (275 B per commit) [code-trace+agent-check: `tmp/m3-probe/mem.mjs`]. M2 measured +214 MB WebContent RSS for the same list in the dev build, so the commit objects are not the main part of that number [inferred]. Task 6 measures again in the dev build and in a release build (feature `dev-options`), so the cause is measured before more cuts are made.

### Payload: `boundary`

```rust
pub struct Commit { pub oid: String, pub parents: Vec<String>, pub author: String, pub time: i64, pub subject: String,
    #[serde(skip_serializing_if = "std::ops::Not::not")] pub boundary: bool }
```

```ts
export type Commit = { oid: string; parents: string[]; author: string; time: number; subject: string; boundary?: true };
```

- The resolve becomes `rev-parse --git-path shallow -q --verify --end-of-options <rev>^{commit}`; the parser takes the **last** line as the OID and the first as the path (a relative path joins the root). The output limit stays 4 096 bytes → 8 192 (a long absolute path).
- After the resolve and before the spawn, the session reads the shallow file: missing file → empty set; else at most 16 MiB (`output_too_large` above), one OID (40 or 64 hex) per line, a bad line → `git_failed`. The set lives in the reader thread.
- `boundary = shallow.contains(oid) && parents.is_empty()`.
- **Shallow file changes during a session** (Codex msg-004, finding 2). A fetch can change the shallow file after our read but before `git log` reads it. Example: the snapshot lists B; the fetch deepens; Git prints B **with** parents and stops at an older boundary C, which is not in the snapshot, so no commit gets a mark and the footer says "Start of history" [code-trace+agent-check: Codex applied the depth-2 set to the depth-3 walk of `tmp/m3-probe/shallow`]. A wrong mark can only appear on a commit that Git prints **without** parents. So the session keeps the identity of the file it actually read: it opens the file once, takes metadata from **that handle** (device, inode, size, mtime in ns), reads the bounded contents from the same handle, and compares the handle metadata before and after the read; only `NotFound` gives a "missing" identity, any other I/O error fails the start. Git 2.39–2.50 write the file by committing `shallow.lock` with a rename and remove it on unshallow, with no in-place rewrite [code-trace: Codex chat-003 msg-006, `shallow.c`, `fetch-pack.c`, `lockfile.h`]. A path `stat` taken apart from the read could pair old bytes with new metadata, so it is not used for the snapshot (Codex msg-006) [inferred]. The session keeps that identity, and the reader checks it again at **each parentless commit**, before it queues that record. Any difference → the session is terminal with the new error `history_changed` ("The repository changed while its history was read. Retry."), and the M2 Retry starts a new session from the top. A change after Git's own read gives a needless error, never a wrong mark. Not covered: a file that changes and then changes back to the same identity between our read and Git's read (accepted, Decisions) [inferred]. Parentless commits are roots and boundaries, so the extra `stat` calls are few.

### Layout (`src/graph/layout.ts`)

```ts
export type LayoutState = { lanes: (string | null)[]; width: number; rows: number };
export const emptyLayout: LayoutState;
export function layoutPage(commits: Commit[], prev: LayoutState): { rows: PageRows; state: LayoutState };
```

`lanes[i]` is the OID that lane `i` waits for. Per commit `c` (row `r`), with `before = lanes`:

1. `col` = the first lane that waits for `c.oid`; else the first free lane; else a new lane at the end. `tip` = no lane waited for it.
2. Every other lane that waits for `c.oid` joins the node: an **in-edge** from that lane, and the lane is freed.
3. Parents, duplicates removed, in order. The first parent: if another lane already waits for it, an **out-edge** `col → that lane` and `col` is freed; else lane `col` waits for it (straight out-edge `col → col`). Each next parent: its lane if one waits for it, else the first free lane, else a new lane; an out-edge `col → j`. A commit with no parents frees `col`.
4. `boundary` (shallow) → no parents (Git printed none), flag BOUNDARY.
5. Trailing free lanes are dropped. `width = max(width, before.length, lanes.length, col + 1)`.

No step looks ahead, and `prev` is not changed (lanes are copied per page, cost O(lanes)). So paged layout equals whole-list layout by construction; the tests prove it. A parent on a later page keeps its lane open; with `--topo-order` every child comes before its parents, so with the full history every open lane closes, except at boundaries, where step 4 opens none [inferred; tested by the validator]. `indexOf` on the lanes is O(lanes) per commit: 51 ms for 35 751 commits with 45 average lanes [code-trace+agent-check], about 1 ms per page.

### Compact rows (`src/graph/rows.ts`)

The mock keeps two full lane arrays per row. M3 keeps per row:

- `col` (Int32), `flags` (Uint8: MERGE, BOUNDARY, TIP),
- `through`: lanes busy before the row, as a bitset of `ceil(width / 32)` Uint32 words in a shared pool (a lane in `through` that is not an in-edge and not `col` is a straight line),
- in-edges and out-edges: lane numbers in a shared **Uint32** pool, with an offset per row. Uint16 would wrap lane 65 536 to 0 and join an edge to the wrong commit without an error (Codex msg-004, finding 3) [code-trace+agent-check: `new Uint16Array([65536])` gives `[0]`]. `LayoutState` has no lane limit below 2³².
- Out-edges: exactly one per unique parent, in parent order, and no others.

`GraphRows` is append-only and grows its typed arrays by doubling; written rows never change. `rowAt(i) -> { col, flags, through: number[], ins: number[], outs: number[] }` decodes one row for rendering and tests. `GraphRows.bytes()` returns the allocated capacity of all its buffers (unused capacity from doubling included). Estimate for the 35 751-commit history: about 1 M busy lane cells → bitsets ~0.3 MB plus edges [inferred]; the mock's arrays would hold ~2.4 M entries. Task 2 measures the real numbers with `bench:graph`.

**What memory counts.** Typed-array storage is outside the JS heap: an 8 MB `Uint32Array` changes `heapUsed` by about 0 and `arrayBuffers` by exactly 8 000 000 (Codex msg-004, finding 4) [code-trace+agent-check]. So `bench:graph` reports `heapUsed` and `arrayBuffers` deltas apart (never `external + arrayBuffers`, because `external` includes `arrayBuffers` [docs-trace: Node `process.memoryUsage`]) and `GraphRows.bytes()`. The gate applies to the retained `GraphRows` storage: `bytes()` plus its `heapUsed` delta, a negative delta counted as 0 so noise cannot offset buffer bytes.

### History store

- Commits are kept **by page** (`pages: Commit[][]` plus start offsets); `commitAt(i)` uses a binary search (pages can be short, M2 4 MiB budget). This replaces `[...commits, ...page]`, which copies the whole list on every page.
- `graph: { rows: GraphRows; state: LayoutState }` belongs to `commitsSession`. A page of the current session runs `layoutPage` and appends, in the same `set` as the commits. The first page of a new session (select, retry, refresh) starts from `emptyLayout`. A retired or stale page is dropped before the layout, so it never touches the graph.
- State exposes `count` (rows loaded) and `shallow` (a boundary was seen). The view reads rows through `commitAt` / `graph.rows.rowAt`; a new `count` re-renders it.

### Graph column (`GraphCell.tsx`)

- One small SVG per visible row (≤ ~80 rows with overscan), from `rowAt`. Lane `i` at `x = 10 + 14·i`, row height 28, node at `y = 14` (mock `graphSvg`). Color by lane: `LANE_COLORS[i % 6]` (mock).
- Paths are **grouped by color**: one `<path>` per color holds all straight lines and curves of that color, so a row has at most 6 paths + the node (not one element per lane). Curves as in the mock (`C` with the middle y).
- Node: filled circle r 4; a merge (2+ parents) is a white circle with a colored ring (mock); a boundary node gets a short dashed stub below it and the title "More history is not available (shallow clone)".
- **Cut and expand** (Codex msg-004, finding 1). By default the column shows `cap` lanes: width `14 + 14 · min(width, cap)` px. The SVG clips lanes ≥ `cap`; a node in such a lane is drawn as a small ring at the right edge with the title "Lane N — show all lanes to see it". A toggle in the Graph header ("Show all lanes" / "Fit graph", also shown in the cut-off title) switches to **all lanes**: the column takes its full width and the table scrolls horizontally (rows and the sticky header get one shared `min-width`, the one scroller already has `overflow: auto`). So every lane and edge can be seen in M3. The toggle state lives in the history store and resets with a new repository (saved in M6).
- `cap` depends on the table width (see Table width), between 4 and 16. Width only grows within a session (no jump back while scrolling).
- `GraphCell` is `memo` by row index, session **and the shown width** (lanes shown, expanded or not), so a page that makes the graph wider redraws the visible rows [docs-trace: React `memo` compares every prop]. The cell width is set by the column container; the memo covers only the drawing.
- SVG presentation attributes (`stroke`, `fill`, `stroke-dasharray`) are attributes, not inline styles, so `style-src 'self'` does not block them [docs-trace: CSP `style-src` covers `<style>` and `style` attributes]; Task 6 checks it in the packaged app.

### Refs column

- `refsAt(refs, head) -> Map<oid, Label[]>`, built with `useMemo` on `refs` and `head`, so a refresh (new refs) updates the labels at once. `Label = { kind: "head-branch" | "local" | "remote" | "tag" | "head"; name; full }`.
- Order per commit: the checked-out branch (blue, green dot, mock `refBadge`), detached `HEAD` (at `head.oid`), other local, remote, tags (tag icon). Tags with `target: null` have no commit and do not show.
- Column 200 px (mock). At most 3 labels, each cut at 120 px with ellipsis, then "+N"; the cell title lists all names.

### Table width

The window min width is 900 px (`tauri.conf.json`), the sidebar 240 px, so the table can be 660 px wide. Graph (up to 238 px) + Refs 200 + Author 140 + Date 112 + Hash 84 do not fit, and with only Author and Hash hidden, Message keeps 110 px (Codex msg-004, finding 1). Rule (agent), from the table width `W` (ResizeObserver on the scroller):

- Message keeps at least **240 px** (padding included) in the fit mode.
- Hide in this order until the rest fits: Author, then Hash (the mock hides both when the drawer is open); then Refs goes from 200 to 120 px; then `cap` goes down from 16 to 4 lanes: `cap = clamp(floor((W − 240 − fixed − 14) / 14), 4, 16)`.
- At `W = 660`: Author and Hash hidden, Refs 120, Date 112 → `cap = 12` lanes (182 px), Message 240 px [inferred: arithmetic].
- The "all lanes" mode ignores `cap` and scrolls horizontally instead.

The rule is a pure function `columnsFor(W, lanes, expanded)` with unit tests; Task 4 checks the window at 900 px by hand.

### Footer

Done and `shallow` → "End of available history (shallow clone)"; else "Start of history" (M2).

### Measurements (Task 6)

- `graph_wide` fixture: `fast-import`, fixed seed, about 30 000 commits: a main line, feature branches that start at random main commits, 1–20 commits each, some "merge main into feature" merges, merged back after a random delay with up to 60 open at a time, and 5 octopus merges (3–5 parents). Target: max lanes 40–80, like the real histories above.
- `GITVIEW_AUTOSCROLL=sweep`: after all pages are loaded, scroll the table from top to bottom at 30 rows per frame and log p50 / p95 / max frame time. "Smooth" = p95 ≤ 17 ms and max ≤ 50 ms on both fixtures (dev build; release numbers recorded).
- Memory: WebContent and app RSS with all commits loaded (recipe from M2 Task 7, baseline 3-commit repository) in the dev build and in a release build made with `--features dev-options` into `CARGO_TARGET_DIR=tmp/target-measure`, so the normal bundle stays as it is. `bench:graph`: `heapUsed` and `arrayBuffers` deltas and `GraphRows.bytes()` for both fixtures (Node, `--expose-gc`), as in Compact rows. Gate: the retained `GraphRows` storage for the 51 000-commit fixture ≤ 5 MB.

## Tasks

One task = one commit; each commit keeps the app working and the checks green. Review batches (option B): Tasks 1–3, then Tasks 4–6.

### [x] Task 1: Shallow boundary in the payload (Rust)

#### Steps:

1. [x] `history.rs`: resolve with `--git-path shallow`; parse path + OID; read the shallow file and its identity (limits, missing file, bad line); pass both to the reader; `Commit.boundary`; identity check at each parentless commit → terminal `history_changed` (Design).
2. [x] `error.rs` + `types.ts`: error code `history_changed`; `types.ts`: `boundary?: true`.
3. [x] Tests (fixtures in `tmp/rust-tests`): a `--depth 2` clone of a history with a merge → the two boundary commits have `boundary: true` and no parents, the others none; a full repository → no `boundary` field in the JSON; a linked worktree of a shallow clone (absolute path) → same marks; a deepened clone (`fetch --deepen=1`) in a new session → new marks; **gated**: a test hook between opening the shallow file and reading it replaces the file (rename) → the snapshot is the file that was read, so a later check sees the change and gives `history_changed`; a test hook between the snapshot read and the spawn deepens the clone → the page that reaches the first parentless commit gets `history_changed`, never a page with a missing or wrong mark, and a new session then marks the new boundary; a missing shallow file that appears during the session → `history_changed`; a shallow file with a bad line → `git_failed`; a missing ref still gives `ref_not_found`; every existing history test stays green.

#### Verification & Tests

- `cargo test`, clippy, fmt; `npm run typecheck`. No `log -z --topo-order` process left (`pgrep -fl "log -z --topo-order"` empty).

### [x] Task 2: Paged layout and compact rows

#### Steps:

1. [x] `src/graph/layout.ts` and `src/graph/rows.ts` as in Design.
2. [x] Test helpers: `synthetic.ts` (seeded random histories in topo order: linear, branches, shared parents, octopus, boundaries); `check.ts` (validator, from the commits, not from the layout's own claims; Codex msg-004, finding 6): each row has exactly one out-edge per unique parent, in parent order, and no others; from each out-edge, follow the lane down row by row: it must be in `through` on every row between, not end early, not enter another node, and arrive at the parent's row as `col` or as an in-edge; every in-edge and every `through` lane of a row is explained by an open edge from above; no lane is busy after the last row of a complete history; a boundary row has no out-edges).
3. [x] Tests: paged = whole-list (`rowAt` of every row and the final state) for linear history, merges, a parent on the next page, shared parents, octopus merges (3 and 5 parents), a merge whose second parent already has a lane, boundaries, and page sizes 1, 2, 500 and random sizes; the validator passes on all of them and on 200 random histories; negative validator tests: an out-edge removed, an edge moved to another lane, a `through` line broken, an extra in-edge → each is reported; `layoutPage` does not change `prev`; the mock case where the edge to the next page disappeared now keeps the lane; a supplied state with 65 536 busy lanes and one row whose new parent lane is 65 536 → `rowAt` returns 65 536 (no wrap).
4. [x] `npm run bench:graph` (`GITVIEW_BENCH=1`): read `git log` of `tmp/fixtures/history-50k` (and `graph-wide` when it exists), layout in pages of 500 and whole, compare, run the validator, print time, max lanes, `GraphRows.bytes()` and the `heapUsed` / `arrayBuffers` deltas (Design → Compact rows). Exit code 1 on a mismatch, a validator error or the 5 MB gate.

#### Verification & Tests

- All validation commands pass; `npm run bench:graph` numbers go into Decisions.

### [x] Task 3: History store keeps pages and the graph

#### Steps:

1. [x] `history.ts`: page list with `commitAt`, `count`, `graph`, `shallow` as in Design; `loadMore` cursor = `count`.
2. [x] `CommitTable.tsx`: read rows through `commitAt` (no visible change yet).
3. [x] Tests (gated fakes, as in M2): pages append and the graph grows in the same update; a page of a retired session changes neither list nor graph; refresh keeps the old list and graph until the new first page, then both restart from an empty layout; select and retry restart the layout; a boundary commit sets `shallow`; all M2 store tests pass with the new list (adapted, not dropped).

#### Verification & Tests

- All validation commands pass. Run the app on `tmp/fixtures/history-50k`: scroll to the end as in M2.

— Review batch 1 (Codex): Tasks 1–3. —

### [x] Task 4: Graph column

#### Steps:

1. [x] `GraphCell.tsx` as in Design (grouped paths, merge ring, boundary stub, cap and overflow ring).
2. [x] `columnsFor(W, lanes, expanded)` (Table width) + ResizeObserver on the scroller; `CommitTable.tsx`: Graph column first with the "Show all lanes" / "Fit graph" toggle, header "Graph", width from `graph.state.width` and `cap`; hidden columns; horizontal scroll in the all-lanes mode; shallow footer.
3. [x] Tests: a linear row has one color path and a filled node; a merge row has a ring and a curve to the second lane; a row with 20 lanes has at most 6 paths, the cap width, and the overflow ring for a node in lane 18; in the all-lanes mode the same row has no ring and the full width; a page that makes the graph wider while earlier rows stay visible redraws them at the new width; `columnsFor` at 660, 760, 860 and 1 200 px keeps Message ≥ 240 px in the fit mode; a boundary row has the dashed stub and its title; the footer text with and without `shallow`.

#### Verification & Tests

- All validation commands pass. Run the app on this repository and on `tmp/m2-probe/wide`; compare with the mock preset "History" (screenshot in `tmp/`). Window at 900 px: Message readable, no horizontal scroll in the fit mode.

### [x] Task 5: Refs column

#### Steps:

1. [x] `refsAt.ts` + `RefBadges.tsx` as in Design; Refs column after Message.
2. [x] Tests: labels for local, remote, tag, the checked-out branch first with the dot, detached `HEAD` label at `head.oid`, a tag with `target: null` absent, "+N" after 3 labels with all names in the title; after a store refresh with a moved branch the label moves to the new commit.

#### Verification & Tests

- All validation commands pass. Run the app on this repository (`m2-history`, `m3-graph`, `master` labels) and on a shallow clone in `tmp/m3-probe/shallow` (boundary marks, footer).

### [x] Task 6: Wide fixture, measurements, roadmap

#### Steps:

1. [x] `#[ignore]` test `graph_wide` builds `tmp/fixtures/graph-wide` (Design); print commits, merges, max lanes.
2. [x] `devAutoScroll.ts`: `GITVIEW_AUTOSCROLL=sweep` mode (Design). Cargo feature `dev-options`: `cfg!(any(debug_assertions, feature = "dev-options"))` on the debug start options.
3. [x] Measure on `history-50k` and `graph-wide`: page gaps (M2 mode), sweep frame times, RSS in dev and release (`dev-options`, separate target dir), `bench:graph`. Write the numbers into Decisions; a miss of the "smooth" or memory gate gets a fix in this task or a recorded decision.
4. [x] Packaged `.app` CSP: the measurement bundle (`--features dev-options`, the same `tauri.conf.json` CSP) logs no CSP violation with the graph and refs columns, after a positive control; the normal bundle builds. Running the normal bundle stays in the second user check.
5. [x] Roadmap: M3 status; M2 Deferred items for shallow boundary and memory point to this plan.

#### Verification & Tests

- All validation commands pass, manual checks above.
- User checks:
  - [ ] Open a repository with many merges (for example a clone of a large project); scroll the whole history; lines connect across page borders (every 500 rows) and nothing freezes.
  - [ ] Packaged `.app` (normal build, `npm run tauri build -- --bundles app`): open `tmp/fixtures/graph-wide` with the repository menu; fonts, graph, refs and the cut look right; "Show all lanes" shows every lane with horizontal scroll, "Fit graph" goes back.

— Review batch 2 (Codex): Tasks 4–6. —

## Decisions

- Plan approved by the user, with the recommended answers to both Open questions (fit mode with at most 16 lanes, fewer in a narrow window, plus "Show all lanes"; lane colors by lane index). User, 2026-12-07.
- Task 1: the reader checks the shallow-file identity with a path `stat` at each parentless commit; an I/O error other than `NotFound` there is `git_failed`, not `history_changed`. The handle metadata before and after the read differ → `history_changed` at the start. Tests that need a bad or huge shallow file use a fake resolve, because real Git refuses a bad shallow file itself (`rev-parse` exit 128) [code-trace+agent-check]. Agent.
- Task 1 check: `pgrep -fl "log -z --topo-order"` also matches other Claude sessions' command lines; the leftover check uses `ps -axo pid,comm,args | awk '$2 ~ /(^|\/)git$/' | grep "log -z"` (exit 1 = none). Agent.
- Task 2 `bench:graph` (Node 22, `--expose-gc`, pages of 500) [code-trace+agent-check]: `history-50k` 51 000 commits, 2 lanes, layout 38 ms whole / 16 ms paged, `GraphRows.bytes()` 1 638 400 B, `heapUsed` delta < 1 KB, `arrayBuffers` delta 1 638 400 B → retained 1.64 MB (gate 5 MB passes). Read-only extra runs (`GITVIEW_BENCH_DIRS`, `GIT_OPTIONAL_LOCKS=0`): a 35 751-commit merge-heavy clone, 110 lanes, 53 ms / 43 ms, 1.90 MB; a 21 699-commit clone, 66 lanes, 0.82 MB. Paged = whole and the validator passes on all three. Agent.
- With the join rule at most one lane waits for a commit, so the layout never makes in-edges; `ins` stays in the row format, the validator and the drawing, because a supplied state may have them and it costs nothing when empty [code-trace: `layout.ts`]. Agent.
- `bench:graph` runs Vitest with `--execArgv=--expose-gc --reporter=verbose --silent=false` (Vitest 5 hides the console of passing tests otherwise); `GITVIEW_BENCH_DIRS=<dir>:<dir>` adds other repositories. Agent.
- Task 3: the pages and the graph live together in one `CommitList` object (`src/app/commitList.ts`: `commitAt`, `count`, `rows`, `state`, `shallow`); the store holds `list`, `count` and `shallow`. A page of the same session appends to the list in place and the new `count` re-renders the view; any other session gets a new list, so a kept (refresh) list never changes. Agent.
- Task 3 check: dev app on `history-50k` with `GITVIEW_AUTOSCROLL=1`: 51 000 commits, 101 page gaps, avg 33.1 ms, max 35.0 ms, longest frame gap 35.0 ms — the same as M2 [code-trace+agent-check: dev log]. Process checks use `ps -axo pid,comm` (by executable), because `pgrep -f` matches other sessions' prompts. Agent.
- Codex batch 1 review (chat-004 msg-003): Tasks 1–3 approved; two Minor findings in the benchmark helper, both reproduced with failing tests and fixed (agent): the shallow path of a linked worktree is absolute and Node `join` broke it (now `resolve`, only the final newline removed); inherited `GIT_*` variables could select another repository (now the same isolated environment as `runner.rs`). The helper moved to `src/graph/readLog.ts` with its own test on `tmp/m3-probe/wt` (skipped when the probe is missing) [code-trace+agent-check]. Codex confirmed: the no-in-edges claim holds for states reached from `emptyLayout`; `git_failed` for a non-`NotFound` stat error is right.
- Task 4 details (agent): the Graph column is at least 72 px (`GRAPH_MIN`) so the header and its toggle fit; the SVG keeps the lane width. The toggle is an icon button (`aria-label` "Show all lanes" / "Fit graph", the title gives the lane count) and shows only when lanes > `cap` or in the all-lanes mode. `minWidth` on the header and rows is set only in the all-lanes mode: in the fit mode the vertical scrollbar (~15 px) made a horizontal scrollbar at 900 px [code-trace+agent-check: screenshot `tmp/m3-t4-900.png`]. `columnsFor` already counts the Refs column (Task 5), so Author hides a little earlier in Task 4 alone. The lane overflow ring is at the right edge of the SVG.
- Task 4 manual check [code-trace+agent-check: screenshots in `tmp/m3-t4-*.png`]: this repository (linear graph), and a 35 751-commit merge-heavy clone (read only) at 1 200 px and with the new debug-only start option `GITVIEW_WINDOW=900x760`: Author and Hash hidden, Message readable, no horizontal scroll, merge rings and curves as in the mock. `tmp/m2-probe/wide` has an unborn `HEAD` (`master`), so the clone was used instead. Autoscroll there: 71 page gaps avg 33.6 ms, longest frame gap 58 ms (dev build; Task 6 measures the sweep).
- Task 5: labels of one kind are sorted by name; the detached `HEAD` label comes before local branches at `head.oid` (Design order). Manual check [code-trace+agent-check: `tmp/m3-t5-repo.png`, `tmp/m3-t5-shallow.png`]: this repository shows `m3-graph` (dot), `m2-history`, `m1-app-shell` at their commits; `tmp/m3-probe/shallow` shows `master` + `origin/master`, dashed stubs on the two commits of its shallow file and "End of available history (shallow clone)". Agent.
- Task 6 fixture: `graph_wide` (seeded LCG, `fast-import`) builds `tmp/fixtures/graph-wide`: 30 000 commits, 29 691 reachable from `main`, 2 029 merges (5 octopus), tags every 2 000 main commits, **71 lanes** (the Rust width count and `bench:graph` agree). Settings tried: 60 open branches / bases ≤ 300 back → 102 lanes; 45 / 100 → 71 (chosen); 40 / 120 → 63; 35 / 150 → 61 [code-trace+agent-check]. Agent.
- Task 6 `bench:graph` [code-trace+agent-check]: `history-50k` retained 1 638 400 B (gate 5 MB passes); `graph-wide` 1 212 416 B, 71 lanes, layout 65 ms whole / 58 ms paged; paged = whole and the validator passes on both.
- Task 6 sweep measurement (`GITVIEW_AUTOSCROLL=sweep`, window 1 200 px, 60 Hz display) [code-trace+agent-check: logs in `tmp/m3-measure/`]. Frame time = the rAF timestamp delta (`performance.now()` inside the callback also counted callback jitter: dev p95 19–21 ms, max 39–61 ms). The sweep first records 120 idle frames at the top as a reference.
  - Dev build, after the row memo (4 runs): `history-50k` p95 20 ms, max 34 / 41 ms, 5 frames > 25 ms of 1 701; `graph-wide` p95 20–21 ms, max 42 / 43 ms, 6–8 of 991. One earlier run had a single 64 ms frame on `history-50k`. Idle reference: p95 23–24 ms, max 27–34 ms.
  - Release build (`dev-options`): `history-50k` p95 18 ms, max 32 ms, 3 of 1 701 frames > 25 ms; `graph-wide` p95 19 ms, max 36 ms, 5 of 991. Idle reference: p95 25 ms.
  - Page gaps while loading (M2 mode): avg 33–35 ms, max 39–59 ms, longest frame gap 30–42 ms on both fixtures and builds.
- Decision (agent, awaiting user confirmation): the plan's "smooth" gate "p95 ≤ 17 ms" cannot hold in this WebView even with no work (idle p95 22–25 ms: the frame clock itself varies), so M3 counts the sweep as smooth when its p95 is not above the idle p95, frames over 25 ms stay below 1 % and max ≤ 50 ms. Met in the release build on both fixtures and in 4 of 5 dev runs (one 64 ms frame) [code-trace+agent-check]. The user check of Task 6 judges the feel by hand.
- Task 6 fix for smoothness: table rows are `memo` components and `columnsFor` is memoized, so a scroll re-renders only the rows that enter the window (before: every visible row on every scroll event). Agent.
- Task 6 memory, RSS with all commits loaded (recipe from M2 Task 7) [code-trace+agent-check]: release (`dev-options`) baseline 3 commits app 83 MB / WebContent 53 MB; `history-50k` 72 MB / 183 MB (**+130 MB** WebContent); `graph-wide` 75 MB / 164 MB (+111 MB). Dev baseline 98 MB / 110 MB; `history-50k` WebContent 243–256 MB (+133–146 MB, M2: +214 MB); `graph-wide` 224–244 MB. The graph rows are 1–2 MB of this (bench); the cause of the rest is not measured (commit objects, rendering and WebKit are guesses [inferred]); no further cut in M3 (Deferred).
- Task 6 CSP check: a `securitypolicyviolation` listener writes `csp: …` lines through `dev_log` (a no-op without dev options). Positive control: a temporary probe that injected an inline script in the packaged app was blocked and logged (`script-src-elem`), then removed. Found: 6 `font-src` violations for `data:` fonts — Vite inlined the two smallest JetBrains Mono subsets (cyrillic-ext, vietnamese) as `data:` URLs since M1; fixed with `build.assetsInlineLimit: 0`. After the fix, the measurement bundle (same `tauri.conf.json` CSP as the normal bundle) logged **no** CSP violation on all three repositories, with the graph and refs columns drawn for every row during the sweep [code-trace+agent-check]. The normal bundle (`npm run tauri build -- --bundles app`) builds (exit 0); opening it is the second user check. Agent.
- Cargo feature `dev-options` (off by default): `DEV_OPTIONS = cfg!(any(debug_assertions, feature = "dev-options"))` gates all debug start options; clippy passes with and without it. The measurement bundle is built into `tmp/target-measure`. Agent.
- Codex batch 2 review (chat-004 msg-007), all four findings checked and fixed by agent, each with a test that failed first [code-trace+agent-check]: (Major) the first hidden lane (x = 10 + 14 · cap) was inside the SVG and ran through the overflow ring → edges are drawn in an inner SVG clipped at 14 · lanes + 3 px, the ring stays outside it; (Minor) three long ref labels hid "+N" → labels shrink with an ellipsis, "+N" never shrinks, the first label (checked-out branch) keeps its width up to 50 % of the cell, and the narrow 120 px Refs column shows 2 labels (the count includes every label not shown); (Minor) the width came from the section, so the scroller's 15 px scrollbar left Message at 231 px → the width is the scroller's `clientWidth`, measured by a callback ref on mount and by a ResizeObserver; (Minor) Task 6 step 4 claimed a normal-bundle runtime check → reworded to the measurement-bundle check, the normal bundle stays in the user check. Screens: `tmp/m3-fix-refs-900c.png` (Refs 200), `tmp/m3-fix-refs-120.png` (Refs 120 and the cut with 21 lanes). The "smooth" criterion stays pending the user's decision (Codex agrees it is reasonable as a proposal).
- Codex re-review (chat-004 msg-009): the graph cut, width and plan fixes are confirmed; a three-digit "+N" still left the narrow cell (label minimums). Fixed by agent: the labels sit in their own `min-w-0 flex-1 overflow-hidden` group and "+N" is outside it, so only the labels give up width. Checked in the app with 1 001 refs on one commit at Refs 120 px: "+999" fully visible, the labels cut to "m." and "f…" [code-trace+agent-check: `tmp/m3-fix2-refs-120.png`].
- Branch `m3-graph` from `m2-history`; merging M1 and M2 into `master` waits for the user. Agent.
- Codex second round (chat-003 msg-006): approve, with the snapshot rule (metadata from the handle that is read) and two text corrections, applied by agent.
- Codex plan review (chat-003 msg-004), all six findings accepted by agent: (Major) lanes past the cut were not reachable → "Show all lanes" mode with horizontal scroll, a 240 px Message minimum and a width-based `cap`; (Major) a deepen between our read and Git's read gave no mark at all, not only a missing root mark → identity check of the shallow file at each parentless commit, terminal `history_changed`; (Major) Uint16 lane numbers wrap at 65 536 → Uint32; (Major) a `heapUsed` gate misses typed-array memory → gate = allocated `bytes()` + the `GraphRows` JS heap delta (a negative delta counts as 0), `arrayBuffers` reported apart; (Minor) memo by row and session missed width changes → width in the memo; (Minor) the validator could not see a dropped edge → exact out-edge rule and negative tests. Findings 1, 3 and 4 checked by hand [code-trace+agent-check]; finding 2 traced [inferred].
- Shallow boundary from the shallow file, read in the same `rev-parse` call as the resolve (no new process); `boundary` only when the commit is listed **and** Git printed no parents; a changed file identity at a parentless commit ends the session with `history_changed` [code-trace+agent-check: probes above]. Accepted gap: the file changes and changes back to the same identity between our read and Git's read. Agent.
- A first parent that already has a lane joins it, so two lanes never wait for the same commit (as `git log --graph` does): 17 % fewer lane cells on a real history [code-trace+agent-check]. Agent.
- Lanes keep their column (no shifting); free lanes are reused first-fit (mock). Shifting lanes would make the graph narrower but adds diagonal edges and makes rows depend on later rows [inferred]. Agent.
- Commits kept by page instead of one copied array; graph rows in typed arrays. Agent.
- Release-build measurement through the off-by-default feature `dev-options` in a separate target dir, because the release build ignores the debug start options and the agent must not change the user's settings. Agent.

## Deferred

- WebContent memory with 51 000 commits is still about +130 MB (release) / +140 MB (dev). The graph rows are 1–2 MB; the cause of the rest is open (a heap snapshot or process investigation must find it) [inferred]. A smaller commit payload (for example author and subject on demand) waits for a milestone that needs it; measure first with a heap snapshot.

- Resizable graph column and a saved width: M6 (saved panel widths).
- Lane compaction (shifting lanes to fill holes) for narrower wide graphs: the all-lanes mode covers access in M3.
- Saved state of the all-lanes toggle: M6 (saved preferences).
- Row selection, drawer, keyboard: M4.

## Open questions

Both decided by the user (2026-12-07): the recommended answers.

1. Graph column in the default (fit) mode — recommended: at most 16 lanes (238 px), fewer in a narrow window so Message keeps 240 px, with "Show all lanes" for the rest, because in the merge-heavy histories measured 74–83 % of nodes are in lanes < 16 and the toggle shows the others [code-trace+agent-check: prototype numbers]. Alternative: all lanes with horizontal scroll by default.
2. Lane colors by lane index (mock) — recommended: keep, because it is stable within a session and needs no state [inferred]; color per branch name needs ref data the walk does not have.
