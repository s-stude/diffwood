---
worth: later
where: src/views/history/BranchExplorer.tsx
added: 2026-12-09
---
# The branch sidebar shows at most 1 000 refs

The sidebar is a plain list with a 1 000-row limit per section (`SECTION_LIMIT`, `refsTree.ts`); repositories with tens of thousands of branches or tags show only part of them. A virtualized tree would remove the limit. Deferred in M2 (`docs/plans/completed/m2-history.md`, Deferred). Unknown that settles it: whether the user opens repositories with that many refs.
