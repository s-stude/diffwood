---
worth: yes
where: src/views/commit/DiffViewer.tsx
added: 2026-12-08
---
# Horizontal scroll comes back as 0 after a tab switch when no long line is in view

Codex's WebKit and Chromium probes (chat-011 msg-007) saw the horizontal offset restored as 0, intermittently, for a deleted file and for a 1 000-change file with some long lines. Traced in the backlog cleanup (`docs/plans/completed/backlog-cleanup.md`, Task 9, Chromium probe with the real `DiffViewer` and Monaco 0.58.0): Monaco applies a restored `scrollLeft` at its next render and limits it to the widest line it has rendered for the new model.

- Fixed: a deleted file in inline mode (its lines are view zones, the only real line is empty) came back at 0 in 18 of 20 runs. `DiffViewer` now sets the saved `scrollLeft` again one frame after the restore: 0 of 20 bad in inline and in split mode.
- Still open: when the long lines are outside the restored viewport (for example long lines only at the top, the view scrolled down to short lines), the width is unknown until those lines render, so the scroll comes back as 0 (reproduced 1 of 1 in the probe; `top` case in `tmp/probe-scroll/`, local). A fix must keep the saved offset and apply it when the content width grows, and drop it when the user scrolls.
