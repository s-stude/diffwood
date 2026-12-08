---
worth: later
where: src/app/details.ts:86
added: 2026-12-08
---
# The commit details drawer reads Git again for a commit it showed a moment ago

Every selection change reads the commit again (`show -s` + `diff-tree`), also when I step back to the commit I just left. A normal commit costs about 20–50 ms, a 100 000-file commit about 0.5 s in the release build. Deferred in M4 (`docs/plans/completed/m4-details.md`, Deferred) because the read is fast enough for normal commits and a cache needs a size limit and a rule for refresh. Unknown that settles it: whether stepping back and forth over large commits feels slow in real use.
