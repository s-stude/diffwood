---
worth: later
where: src/views/history/CommitTable.tsx:234
added: 2026-12-09
---
# A history refresh scrolls the commit list back to the top

`CommitTable` sets `scrollTop = 0` whenever `commitsSession` changes, and a refresh (⌘R) starts a new session (`history.ts` refresh), so the list jumps to the first commit. Planned in M2 for M5b ("Keep scroll position over a refresh", `docs/plans/completed/m2-history.md`, Deferred); M5b kept only the diff view state. Found again in the backlog cleanup plan review (Codex chat-000 msg-002). A fix must decide what to keep when the commit at the old position is gone or moved. Unknown that settles it: whether the user refreshes often enough while scrolled down for this to matter.
