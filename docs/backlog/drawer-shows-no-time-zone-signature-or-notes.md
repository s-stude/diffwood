---
worth: later
where: src/views/history/CommitDrawer.tsx:80
added: 2026-12-08
---
# The commit drawer shows no author time zone, signature status or notes

Dates show in local time only; a signed commit shows no signature state; Git notes are not shown (`show -s` runs with `--no-show-signature --no-notes`). Left out of M4 scope (`docs/plans/completed/m4-details.md`, Deferred). Signature checks run `gpg` / `ssh-keygen`, so they need their own read-only and timeout rules. Unknown that settles it: which of the three users want.
