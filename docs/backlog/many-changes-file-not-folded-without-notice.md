---
worth: yes
where: src/diff/options.ts
added: 2026-12-08
---
# A file with more than 1 000 changes is not folded, and nothing says why

Since M5b Task 6 the diff hides unchanged lines only when the file has at most `FOLD_MAX_CHANGES` (1 000) changes, because Monaco 0.58.0 makes one overlay widget per hidden region and its cost grows with the square of the count (1.3 s frame at ~3 000 changes). Above the limit all lines show without a message. The user accepted this for M5b and asked for this item: a short notice ("Unchanged lines are not folded: this file has more than 1,000 changes"), or folding without Monaco's per-region widgets.
