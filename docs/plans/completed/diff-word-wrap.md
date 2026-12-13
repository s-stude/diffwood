# Plan: Word Wrap in the File Diff View

Status: done. Updated: 2026-12-13.

## Validation Commands

- `npm run lint`
- `npm run typecheck`
- `npm test`
- `npm run build`

## Goal

"word wrap in file diff view": long lines in the commit file diff wrap at the edge of the pane.

## Keep

- Side by side / Inline switch, change navigation, folding of unchanged regions, view-state restore per tab.
- Preferences format version 1: an old file without the new field loads with the default.

## Remove / Add

- Add `diffWrap: boolean` to the saved preferences (default `false`).
- Add `diffWrap` and `setDiffWrap` to the tabs store, saved through `onDiffWrap` like `diffMode`.
- Add a "Wrap" toggle button in the diff header, next to the Side by side / Inline switch.
- `DiffViewer` sets Monaco `diffWordWrap` from a `wrap` prop.

## Design

- Monaco draws the wrapped rows; the line number shows on the first row only. In Inline mode, each row of a wrapped deleted line has a minus sign. Row heights come from Monaco; the diff view does not use `@tanstack/react-virtual`.
- The toggle is app-wide, like `diffMode`.

## Tasks

### [x] Task 1: Word wrap toggle, saved in preferences

#### Steps:

1. [x] `preferences.ts`: field, default, parse
2. [x] `tabs.ts` and `historyMount.ts`: state, setter, save callback
3. [x] `DiffViewer.tsx`: `wrap` prop sets `diffWordWrap`
4. [x] `DiffHeader.tsx` and `CommitView.tsx`: the toggle button
5. [x] Tests: preferences parse, tabs store, header toggle

#### Verification & Tests

- `npm run lint && npm run typecheck && npm test && npm run build`

## Decisions

- Toggle, saved in preferences, off by default — user, 2026-12-13.
- `diffWordWrap` sets wrap on both sides. Each mode change also sets `wordWrapOverride2: "inherit"`: Inline mode sets that override to `off` on the hidden original side and side by side mode does not clear it, so the original side stopped wrapping after Inline → Side by side [code-trace+agent-check: monaco-editor 0.58.0 `diffEditorEditors.js` `_adjustOptionsForLeftHandSide`; Codex checked the wrap columns in Chromium] — agent, Codex review.

## Deferred

## Open questions
