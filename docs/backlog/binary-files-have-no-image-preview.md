---
worth: later
where: src/views/commit/CommitView.tsx
added: 2026-12-09
---
# Binary files show no preview, and LFS files show only the pointer

An image or other binary file shows "Binary file — not shown" with its size, no picture. A Git LFS file shows its pointer text, because the app reads blobs only and runs no network or `git lfs` command (ADR-002). Deferred in M5a (`docs/plans/completed/m5a-diff.md`, Deferred). An image preview needs the blob bytes in the page (a size limit; the CSP allows `img-src data:` already); LFS content needs a fetch, which goes against ADR-002 and is the user's decision. Unknown that settles it: whether the user reviews image changes in this app.
