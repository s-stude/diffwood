---
worth: later
where: src/views/history/columns.ts:26
added: 2026-12-09
---
# The graph column cannot be resized

The graph column width comes from the lane count (`graphWidth`, capped; "all lanes" shows every lane with a horizontal scroll). M3 deferred a resizable graph column with a saved width to M6 (`docs/plans/completed/m3-graph.md`, Deferred); M6 saved the drawer and sidebar widths but not this one. Unknown that settles it: whether the automatic width plus "all lanes" is enough for the user.
