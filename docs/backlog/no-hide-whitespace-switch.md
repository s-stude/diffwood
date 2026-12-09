---
worth: later
where: src/diff/options.ts
added: 2026-12-09
---
# The diff has no "hide whitespace" switch

`ignoreTrimWhitespace` is fixed at `false`, so indentation-only changes always show. Roadmap Open question 7 says "later"; deferred in M5a (`docs/plans/completed/m5a-diff.md`, Deferred). Monaco has the option; it needs a toggle in the diff header and maybe a saved preference. Unknown that settles it: whether the user wants it.
