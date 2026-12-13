# Diffwood release notes

## 1.1.0 — 2026-12-13

Diffwood 1.1.0 adds two features to the history and the file diffs. The requirements, the install steps and the saved settings file are the same as in 1.0.0 (below).

### New

- **Commit ranges.** In History, ⇧-click a second commit, or use ⇧↑ ⇧↓, to select adjacent commits of one line of history. The details panel becomes "Commit range": the number of commits, the first and last short hashes, their dates, up to 8 subjects and the combined changed files. A copy button gives the matching `git diff` command. Enter, **Open in tab** or a double-click on a file opens one diff of the whole range in a tab, with the usual file diff view.
  - The range diff compares the first parent of the oldest selected commit with the newest one. A range that includes the first commit of the repository compares with an empty tree.
  - Diffwood checks each selection with Git. A selection that is not one line of history (for example two branches, or only part of a merged branch) shows a warning and opens no tab. A merge commit as the oldest commit is compared with its first parent, as in the details of one commit.
- **Word wrap in file diffs.** The **Wrap** button in the diff header wraps long lines on both sides. The choice applies to all tabs and is saved with the other preferences (default: off).

### Keyboard shortcuts

New in History: ⇧↑ ⇧↓ selects a range of commits (or ⇧-click), and Enter opens the commit or the range in a tab. Help → Keyboard Shortcuts (⌘/) shows the full list.

### Install

1. Open `Diffwood_1.1.0_aarch64.dmg`.
2. Drag **Diffwood** to **Applications**. If 1.0.0 is installed, replace it. Your settings stay.
3. Do the "Open Anyway" steps of 1.0.0 (below) once for this version.

### Known limits

- A range must be adjacent commits of one line of history. You cannot select separate commits (⌘-click).
- The limits of 1.0.0 (below) still apply.

## 1.0.0 — 2026-12-09

Diffwood is a read-only Git explorer for macOS. It shows branches, the commit history with its graph, commit details and file diffs. It never changes a repository: it runs only Git commands that read.

### Requirements

- macOS 13.3 or later on a Mac with Apple silicon (M1 or later). This build has no Intel version.
- Git 2.39 or later, from one of:
  - the Xcode Command Line Tools: run `xcode-select --install` in Terminal;
  - Homebrew: `brew install git`.

  Without Git, the app opens and shows: "Git is not installed. Install the Xcode Command Line Tools (xcode-select --install) or Homebrew Git." If the Command Line Tools are missing, it shows: "Git needs the Xcode Command Line Tools. Run xcode-select --install in Terminal, then open the repository again." On Git older than 2.45, partial clones are not opened.

### Install

1. Open `Diffwood_1.0.0_aarch64.dmg`.
2. Drag **Diffwood** to **Applications**.
3. Start Diffwood from Applications. macOS shows that it cannot check the app for malicious software. Click **Done**.
4. Open **System Settings → Privacy & Security**. Scroll down to **Security**. Next to "Diffwood was blocked to protect your Mac", click **Open Anyway**.
5. Confirm with your password or Touch ID, then click **Open Anyway** again.

You do these steps once for each installed version. Why: this build is not signed with an Apple Developer ID and not notarized by Apple (it has only an ad-hoc signature). On macOS 15, Control-click → Open no longer skips this check, so use System Settings.

### Keyboard shortcuts

Help → Keyboard Shortcuts (⌘/) shows the list in the app.

| Keys | Action |
| --- | --- |
| ⌘O | Open a repository |
| ⌘R | Refresh the history |
| ⌘W | Close the commit tab |
| ⇧⌘W | Close the window |
| ⌘1…9 | Go to History (⌘1) or a commit tab |
| ⌘/ | Show or hide the shortcuts |
| ↑ ↓ | History: move the selection; commit tab: previous or next file |
| Page Up / Page Down, Home / End | History: move by one page, first or last loaded commit |
| Enter | History: open the commit in a tab |
| Esc | Close the details or a menu |
| ⌥↑ ⌥↓ | Commit tab: previous or next change |

A middle click on a commit tab closes it. In a filter field, Esc leaves the field.

### Saved settings

The recent repositories, the preferences (sidebar and details widths, diff mode, collapsed folders, "all lanes") and the window size and position are in `~/Library/Application Support/com.diffwood.diffwood/settings.json`. At its first start, the app copies the settings of the earlier codename build from `~/Library/Application Support/dev.gitview.app/` once. It leaves that folder in place; you can delete it. If the settings file has content the app cannot use (for example after a crash during a save), the app keeps a copy of it (`settings.damaged-<date>.json`) next to it and starts with default settings. If the file cannot be read at all (for example no permission) or the copy cannot be made, the app shows a notice, uses default settings and saves no changes in that session; the file stays as it is. If the saved window position is no longer on a screen (for example after a monitor was removed), the window opens in the center.

### Known limits

- With very long histories (50 000 commits loaded) the page uses about 130 MB more memory.
- After a commit tab is closed, the diff editor keeps the last closed view in memory until the next one opens.
- Commit tabs cannot be reordered or closed as a group (a middle click closes one tab).
- The details panel shows no time zone, signature status or notes.
- After a tab switch, the horizontal scroll of a diff comes back at the start when no long line is in view.

### Third-party software

Help → Third-Party Notices lists the licenses of the software and the font in the app.
