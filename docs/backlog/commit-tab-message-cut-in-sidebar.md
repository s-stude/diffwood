---
worth: yes
where: src/views/commit/ChangedFiles.tsx:70
added: 2026-12-08
---
# The commit tab's sidebar cuts the commit message

When a commit opens in a tab, the "Changed files" sidebar shows only the subject (the list row's `%s`) on one line with `truncate`, so a long subject ends in "…" and the body is not shown at all (the full text is only in the `title` tooltip). The user asked to wrap the lines and show the commit message (request during the M5a user checks).

The tab's details store already has the full message (`CommitDetails.message`; the drawer shows it with `messageBody` and `break-words whitespace-pre-wrap`). Open point for the fix: how much of a long body the 240 px sidebar shows before the file tree (a height limit with its own scroll, as the drawer's message has `max-h-[30vh]`, or a "more" toggle), so the file list keeps room. Deferred: found after M5a's implementation, not part of its scope.
