---
worth: later
where: src/styles/app.css
added: 2026-12-08
---
# Inline mode shows one empty removed line for an added file

Side by side hides the red fill on the empty side (`gv-no-old`, M5b Task 4), but inline mode keeps Monaco's one empty removed line, because its deleted lines are view zones in the modified editor. Cosmetic. Unknown: whether a static rule can hide that view zone without hiding real removed lines.
