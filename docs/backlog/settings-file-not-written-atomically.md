---
worth: later
where: src/services/settings.ts
added: 2026-12-09
---
# The settings file is not written atomically

The store plugin writes `settings.json` in place. A crash or power loss during a save can leave a damaged file; the preflight then keeps a copy (`settings.damaged-<date>.json`) and starts with default settings, so the recent list and preferences are lost. A write to a temporary file and a rename would prevent that, but needs our own save path instead of the plugin's. Deferred in M6 (`docs/plans/completed/m6-desktop.md`, Deferred, "ask the user for a backlog item"). Unknown that settles it: whether a lost settings file has happened or matters enough to replace the plugin's save.
