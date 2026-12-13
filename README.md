# Diffwood

**A fast, read-only Git explorer for macOS.** Diffwood shows your branches, the commit history with its graph, the details of each commit and clear file diffs. It never changes your repository: it runs only Git commands that read. Open a repository, look at what changed and why, and close it. Nothing is staged, committed, checked out or pushed.

![Diffwood: commit history with the commit details](docs/screenshots/details.png)

## Features

- **History and graph.** All local branches, remote branches and tags in one sidebar, with a search field. The commit table shows the graph, the message, the refs, the author, the date and the hash. It stays fast with very long histories (50 000+ commits).
- **Commit details.** Click a commit to see the full message, the author, the date, the parents, the refs and the changed files as a folder tree with a file filter.
- **Side-by-side and inline diffs.** Open a commit in its own tab to read each file diff with syntax colors. Unchanged code folds away, and long lines can wrap. Go to the previous or next file (↑ ↓) and the previous or next change (⌥↑ ⌥↓).
- **Commit ranges.** ⇧-click or ⇧↑ ⇧↓ selects adjacent commits. The details panel shows their combined changed files, and Enter opens one diff of the whole range in a tab.
- **Tabs.** Keep many commits open at once. ⌘1…9 goes to a tab, ⌘W or a middle click closes it.
- **Keyboard first.** Each main action has a key. ⌘/ shows the full list.
- **It remembers.** Recent repositories, panel widths, the diff mode and word wrap, collapsed folders and the window size and position stay the same after a restart.
- **Safe by design.** Diffwood only reads. You can open any repository and change nothing in it.

![Commit details: message, metadata and changed files](docs/screenshots/details.png)

![Side-by-side diff in a commit tab](docs/screenshots/diff-side-by-side.png)

![Inline diff](docs/screenshots/diff-inline.png)

![Keyboard shortcuts (⌘/)](docs/screenshots/keyboard-shortcuts.png)

## Install

Download `Diffwood_<version>_aarch64.dmg`, open it and drag **Diffwood** to **Applications**. This build is not notarized by Apple, so macOS blocks the first start once: open **System Settings → Privacy & Security** and click **Open Anyway**. The [release notes](docs/release-notes.md) give the full steps, the requirements and the known limits.

Diffwood needs macOS 13.3 or later on Apple silicon and Git 2.39 or later (the Xcode Command Line Tools or Homebrew Git).

# Development

Diffwood (codename GitView) is built with Tauri v2, React and TypeScript. The Rust backend runs the Git command line.

Plans: [roadmap](docs/plans/completed/roadmap.md) (M0–M6 done). Release notes: [docs/release-notes.md](docs/release-notes.md). Open work: [docs/backlog/](docs/backlog/). Decisions: [ADRs](docs/adr/README.md). UI mock: `npm run mocks`, then open http://localhost:3000.

## Requirements

- macOS 13.3 or newer
- Git 2.39 or newer (Xcode Command Line Tools or Homebrew). On Git older than 2.45, partial clones are not opened.
- For development: Node 22+, Rust (stable), Xcode Command Line Tools

## Run and check

```sh
npm install
npm run tauri dev          # run the app
npm run lint               # ESLint + Prettier
npm run typecheck          # tsc -b
npm test                   # Vitest
npm run build              # frontend build
(cd src-tauri && cargo fmt --check && cargo clippy --all-targets -- -D warnings && cargo test)
npm run release            # ad-hoc signed .app and .dmg in src-tauri/target/release/bundle (checks the third-party notices first)
npm run notices            # rewrite src-tauri/resources/THIRD-PARTY-NOTICES.txt after a dependency change
```

Rust test fixtures are created in `tmp/rust-tests`.

```sh
(cd src-tauri && cargo test --release -- --ignored history_50k --nocapture)   # builds tmp/fixtures/history-50k once, prints page times
(cd src-tauri && cargo test --release -- --ignored graph_wide --nocapture)   # builds tmp/fixtures/graph-wide once (merge-heavy, ~70 lanes)
npm run bench:graph   # graph layout check and memory on the fixtures (GITVIEW_BENCH_DIRS=<dir>:<dir> adds others)
```

Debug builds only (`npm run tauri dev`), for checks without the folder dialog or key input:

- `GITVIEW_OPEN=<path>` opens that repository at start and does not read or write the settings.
- `GITVIEW_AUTOSCROLL=1` scrolls the commit table to the end and prints timings (`[gitview-dev] autoscroll: …`).
- `GITVIEW_AUTOSCROLL=sweep` does the same, then scrolls the whole list from top to bottom (30 rows per frame) and prints frame times (`[gitview-dev] sweep: …`).
- `GITVIEW_DEV_REFRESH=<seconds>` refreshes the history on a timer.
- `GITVIEW_WINDOW=<width>x<height>` sets the window size at start (for example `900x700`, the minimum width).
- `GITVIEW_AUTOSCROLL=menu:<event>` sends a menu event (`open-repository`, `refresh`, `show-shortcuts`, `show-notices`, `close-tab`) 2 s after the start.
- `GITVIEW_SETTINGS_BASE=<dir>` uses `<dir>` instead of `~/Library/Application Support` for the settings; `GITVIEW_PREFS=set|log` changes or logs the preferences, then quits; `GITVIEW_PREFLIGHT_ONLY=1` runs the settings preflight (migration and damaged-file guard), logs it and quits.

These options also work in a release build made for measurements: `CARGO_TARGET_DIR=tmp/target-measure npm run tauri build -- --bundles app --features dev-options` (a separate target folder, so the normal bundle stays as it is).

## Notes

- `GITVIEW_GIT=/path/to/git` selects the Git executable (no fallback). With `open`: `open --env GITVIEW_GIT=... Diffwood.app`.
- Settings (recent repositories and preferences) are in `~/Library/Application Support/com.diffwood.diffwood/settings.json`. At the first start, the app copies the settings of the codename build (`~/Library/Application Support/dev.gitview.app/settings.json`) once and leaves the old folder in place; you can delete it.
- The Cargo package and the executable keep the codename `gitview` (not shown in the app).
- Third-party notices: `npm run notices` ([docs/third-party-notices.md](docs/third-party-notices.md)); every `tauri build` checks them.
- macOS asks for access the first time the app reads a repository in Documents, Desktop or Downloads.
