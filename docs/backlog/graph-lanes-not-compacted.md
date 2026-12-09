---
worth: later
where: src/graph/layout.ts
added: 2026-12-09
---
# Graph lanes are not compacted

When a branch ends, its lane stays empty until a new branch takes it; lanes are not shifted to close the holes, so wide merge-heavy graphs stay wider than needed. "All lanes" gives access to every lane. Deferred in M3 (`docs/plans/completed/m3-graph.md`, Deferred). Unknown that settles it: whether narrower graphs are worth the extra edge bends that shifting adds.
