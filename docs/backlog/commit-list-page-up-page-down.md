---
worth: yes
where: src/views/history/useHistoryKeys.ts:31
added: 2026-12-08
---
# Page Up / Page Down do not scroll the commit list

In the History tab only ↑ / ↓ move the commit selection one row at a time (`onHistoryKey`). The user asked for Page Up / Page Down to scroll the commit list (request during the M5a user checks). Open point for the fix: whether they only scroll the table by one page (as in a list view) or also move the selection by a page (as ↑ / ↓ move it by one row); Home / End would fit the same change. Deferred: a new feature, not part of M5a.
