---
worth: later
where: src/app/tabs.ts
added: 2026-12-09
---
# Open commit tabs are not restored after a restart

Commit tabs and their view state (file, parent, scroll) live only for the app session; after a quit and a new start only the History tab is open. M5b decided "Saving open tabs to disk is not planned" (`docs/plans/completed/m5b-tabs.md`, Deferred), and M6 kept it (`docs/plans/completed/m6-desktop.md`, Keep: "Tabs and their view state stay per app session"). Saving them needs a place in `settings.json` per repository, a byte budget, and a rule for commits that are gone after a rewrite. Unknown that settles it: whether the user wants the tabs back after a restart.
