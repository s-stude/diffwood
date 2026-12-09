---
worth: later
where: src/app/details.ts
added: 2026-12-09
---
# Incomplete commit details stay until another commit is shown

In a shallow or partial clone, details can be incomplete (`boundary`, `lines_unavailable`: renames found only when exact, no line counts). The caches do not keep such results, but the details store returns early for the same key, so a switch to History and back, or a history refresh, shows the old incomplete details until another commit is selected in the same store. Found in the backlog cleanup (`docs/plans/completed/backlog-cleanup.md`, Deferred; the CommitView test of the batch 2 fix). Rare: it needs objects to arrive while the app is open. Unknown that settles it: whether a refresh should re-read the shown details (cost: one Git read per refresh).
