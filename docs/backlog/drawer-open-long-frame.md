---
worth: later
where: src/views/history/CommitDrawer.tsx:80
added: 2026-12-08
---
# Opening the commit drawer takes one long frame (49–68 ms)

When the drawer opens (first ↓ or click), one frame takes 49–68 ms in the release build on `tmp/fixtures/history-50k` (`GITVIEW_AUTOSCROLL=step-closed`, 3 of 3 runs); the M4 gate allows 50 ms. Stepping with the drawer open stays at 20–29 ms, but its p95 is 0–2 ms above the idle p95. Found in M4 Task 6; the user accepted both as an exception (`docs/plans/completed/m4-details.md`, Decisions). Causes not found. Next step: a Web Inspector timeline of the drawer opening (table column change, drawer mount, file tree). Unknown that settles it: whether the cause is cheap to remove.
