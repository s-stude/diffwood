# GitView (codename)

A read-only Git repository explorer for macOS: browse branches, history and commits without changing the repository. Tauri v2 + React + TypeScript; the Rust backend runs the Git command line.

Plans: [roadmap](docs/plans/roadmap.md). Decisions: [ADRs](docs/adr/README.md). UI mock: `npm run mocks`, then open http://localhost:3000.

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
npm run tauri build -- --bundles app   # unsigned .app in src-tauri/target/release/bundle/macos
```

Rust test fixtures are created in `tmp/rust-tests`.

```sh
(cd src-tauri && cargo test --release -- --ignored history_50k --nocapture)   # builds tmp/fixtures/history-50k once, prints page times
```

Debug builds only (`npm run tauri dev`), for checks without the folder dialog or key input:

- `GITVIEW_OPEN=<path>` opens that repository at start and does not read or write the settings.
- `GITVIEW_AUTOSCROLL=1` scrolls the commit table to the end and prints timings (`[gitview-dev] autoscroll: …`).
- `GITVIEW_DEV_REFRESH=<seconds>` refreshes the history on a timer.
- `GITVIEW_WINDOW=<width>x<height>` sets the window size at start (for example `900x700`, the minimum width).

## Notes

- `GITVIEW_GIT=/path/to/git` selects the Git executable (no fallback). With `open`: `open --env GITVIEW_GIT=... GitView.app`.
- Settings (recent repositories) are in `~/Library/Application Support/dev.gitview.app/settings.json`.
- macOS asks for access the first time the app reads a repository in Documents, Desktop or Downloads.
