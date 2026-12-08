---
worth: yes
where: src/views/commit/DiffViewer.tsx
added: 2026-12-08
---
# Horizontal scroll sometimes comes back as 0 after a tab switch

Codex's WebKit and Chromium probes (chat-011 msg-007) saw the horizontal offset restored as 0, intermittently, for a deleted file and for a 1 000-change file with some long lines. It also happens before M5b Task 6 (`33c7927`); a repeated deleted-file run at `bc787fd` passed 3 of 3, an earlier run failed. Not traced. Logs: `tmp/review-chat011-fix/probe/`, `tmp/review-chat011-t6/probe/` (local, not in git).
