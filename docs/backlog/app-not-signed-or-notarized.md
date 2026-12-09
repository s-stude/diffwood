---
worth: later
added: 2026-12-09
---
# The app is not signed with a Developer ID or notarized

The release build has an ad-hoc signature, so a downloaded copy needs "Open Anyway" in System Settings (twice), and macOS can ask again for folder access (Documents, Desktop) after each new build, because it stores the answer per code signature (M1 Deferred). A Developer ID signature and notarization remove both. Deferred in the roadmap and M6 (`docs/plans/completed/m6-desktop.md`, Deferred). It needs an Apple Developer account (yearly cost) and a distribution decision (roadmap Open question 7): the user's.
