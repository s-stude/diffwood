---
worth: later
added: 2026-12-09
---
# There is no Intel (universal) build

`npm run release` builds for Apple silicon only (`Diffwood_<version>_aarch64.dmg`). A universal build needs the `x86_64-apple-darwin` Rust target and `--target universal-apple-darwin`, and a check on an Intel Mac. Roadmap Open question 6; deferred in M6 (`docs/plans/completed/m6-desktop.md`, Deferred). Unknown that settles it: whether anyone will run the app on an Intel Mac.
