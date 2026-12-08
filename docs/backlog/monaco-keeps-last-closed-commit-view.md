---
worth: later
where: src/views/commit/DiffViewer.tsx
added: 2026-12-08
---
# Monaco keeps the last closed commit view in memory

After the last commit tab closes, Monaco's module-level hover delegate factory keeps the last editor's services, and through `ScopedContextKeyService._domNode` (our editor host) the whole detached commit view (about 440 DOM nodes, ~46 KB self size in Chromium). The next editor replaces it, so it does not grow [code-trace; not measured over several open-close cycles]. Found by the M5b heap check (`docs/plans/completed/m5b-tabs.md`, Decisions, Task 6; Codex chat-011 msg-007, msg-009). A fix of ours: cut the host off its parents on unmount. Unknown: whether the fix is worth its risk for ~46 KB.
