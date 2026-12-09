---
worth: later
added: 2026-12-09
---
# The history does not refresh when the repository changes

A commit, fetch or checkout made outside the app shows only after ⌘R (Refresh). A file system watcher on `.git` (refs, HEAD, packed-refs) could refresh the history. Not in the roadmap; noted in M2 (`docs/plans/completed/m2-history.md`, Deferred). It interacts with `history-scroll-resets-on-refresh.md` (each refresh scrolls to the top today). Unknown that settles it: whether the user wants an automatic refresh or a manual one is enough.
