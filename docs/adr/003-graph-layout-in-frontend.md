# ADR-003: Compute the commit graph layout in the frontend

- **Date:** 2026-12-07
- **Status:** accepted
- **Who decided:** user
- **Related:** `docs/plans/completed/roadmap.md` open question 4, milestone M3; `docs/mocks/index.html` (`layout()`)

## Context

The graph column needs a lane (column) for each commit and the edges between rows. It can be computed in Rust or in the frontend. The mock already has a ~30-line lane algorithm that needs only the ordered commits and their parent hashes. The user answered "graph on the front".

## Decision

Rust sends commits in `git log --topo-order` order with full parent hashes, page by page, inside one history session (ref resolved once to an OID; see roadmap M2). The frontend computes lanes and edges with an incremental function `layoutPage(commits, previousState) -> { rows, state }`, so that a new page continues the layout.

The mock's `layout()` is adapted, not reused as is: it removes parents that are not in the list (`docs/mocks/index.html:288`), so an edge to a commit on the next page disappears (Codex review, chat-000 msg-002, checked by hand). Parents that are not loaded yet stay as open lanes; a parent that is missing from the repository (shallow clone) ends its lane with a mark. Paged layout must equal whole-list layout in tests. The SVG for each row is drawn from that layout. Rejected: layout in Rust, because it couples the backend to the rendering and the frontend can do it page by page.

## Consequences

The backend stays small and does not know about the graph. The layout code is a pure TypeScript function with unit tests. The layout state (active lanes, width) and the rows stay in memory. The number of active lanes depends on the history shape, so it is not always small; rows are stored compactly and memory is measured on a 50k-commit fixture in M3. A branch change resets the layout.

## How to reverse

Say "move the graph to Rust". Port the layout function to Rust, add lane data to the `get_commits` payload, and remove the frontend function.
