---
worth: later
where: src-tauri/tauri.conf.json:5
added: 2026-12-09
---
# A dev run reads and writes the settings of the installed app

`npm run tauri dev` uses the same identifier (`com.diffwood.diffwood`) as the release app, so it loads and saves `~/Library/Application Support/com.diffwood.diffwood/settings.json`: recent repositories, widths and window place change for both. Only runs with `GITVIEW_OPEN` or `GITVIEW_SETTINGS_BASE` (dev options) are kept apart (`settings_file.rs`). Deferred in M2 (`docs/plans/completed/m2-history.md`, Deferred) to M6, which chose the identifier but kept one folder. A fix is a separate folder for debug builds (for example `appDirectoriesOverride` or a `.dev` suffix). Unknown that settles it: whether the user wants dev runs to share their real settings (handy) or keep them apart (safe).
