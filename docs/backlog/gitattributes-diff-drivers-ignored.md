---
worth: later
where: src-tauri/src/git/file_diff.rs
added: 2026-12-09
---
# The diff ignores `.gitattributes` diff drivers and textconv

The app reads raw blobs and diffs them in Monaco, so `diff=<driver>` with an external command or `textconv` (for example a driver that shows a document as text) has no effect, and `-diff` / `binary` marks are not read. Running such drivers means running user-configured programs: it needs read-only and timeout rules (ADR-002). `working-tree-encoding` is a separate case: it converts content on checkout, and the committed blob that the app reads is already in its stored form; at most the view could say which encoding the working tree uses. Deferred in M5a (`docs/plans/completed/m5a-diff.md`, Deferred; split in the backlog cleanup plan review, Codex chat-000 msg-002). Unknown that settles it: whether the user's repositories use such attributes.
