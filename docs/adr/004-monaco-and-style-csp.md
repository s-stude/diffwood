# ADR-004: Monaco diff editor, bundled locally, with a split style CSP

- **Date:** 2026-12-08
- **Status:** accepted
- **Who decided:** user (recommended answer to M5a Open question 1, accepted 2026-12-08)
- **Related:** `docs/plans/completed/m5a-diff.md` (Design → Monaco, CSP; Open question 1), roadmap M5a and Open question 5

## Context

M5a needs a diff view with side by side and inline modes, syntax highlight, line numbers and change navigation, with no network. Roadmap Open question 5 chose Monaco. Monaco 0.58.0 adds `<style>` elements at run time (`createStyleSheet`, no nonce support) and writes `style="top:…"` attributes through `innerHTML` for view lines, line numbers and view zones. Under the app's CSP `style-src 'self'` this gave about 420 `style-src-attr` and 3 `style-src-elem` violations in WebKit: all lines at top 0, no token colors, no diff backgrounds. Probes of seven CSP variants in WebKit 2370 and Chromium (`tmp/m5a-probe/monaco/results`, `shots/`) showed that only `'unsafe-inline'` for style elements and style attributes works; a nonce in `style-src` makes the browser ignore `'unsafe-inline'` there. The user accepted the recommended answer: "use your recommended answers for the open questions".

## Decision

- `monaco-editor` pinned exact at `0.58.0`, imported as ESM through Vite (`monaco-editor/editor`, the diff editor and a few editor features, the Monarch tokenizers of `languages/definitions/register.all`, `editor.worker?worker`). No `@monaco-editor/react` (it loads from a CDN by default and keeps its own model rules), no language-service workers.
- Monaco loads lazily (`src/diff/monaco.ts`), so the main bundle does not grow; the first commit tab loads it.
- CSP: `default-src 'self'; script-src 'self'; style-src 'self'; style-src-elem 'self' 'unsafe-inline'; style-src-attr 'unsafe-inline'; font-src 'self'; img-src 'self' data:; connect-src ipc: http://ipc.localhost`. Only the style directives change; scripts, fonts, images and connections stay as they were. The split directives keep working if Tauri adds a nonce to `style-src` (Tauri 2.13 does so only when `index.html` has `<style>`).
- Our own code still sets styles only through React (CSSOM) and SVG attributes. Monaco is the only code that uses inline style elements and attributes.
- Rejected: CodeMirror 6 with `@codemirror/merge` (may keep the strict CSP, but needs new research and changes roadmap Open question 5); a CSP nonce (does not cover style attributes, and disables `'unsafe-inline'`).

## Consequences

- An HTML injection could now also inject CSS (style elements and attributes). Script injection stays blocked by `script-src 'self'`, and remote loads (also from a CSS `url()`) stay blocked by `default-src` / `font-src` / `img-src`. React escapes our text and Monaco escapes file content into its token spans.
- The packaged app is checked offline in M5a Task 4 (no `csp:` log line, lines laid out, colors on) with a positive control (the old CSP logs violations).
- The Monaco chunk (about 2.7 MB JS, 0.33 MB worker, 0.1 MB CSS, 0.15 MB codicon font before gzip) is part of the app bundle.
- `npm audit` reports `dompurify` ≤ 3.4.18 advisories (`SAFE_FOR_TEMPLATES` bypasses) through `monaco-editor` ≥ 0.54. The app shows only read-only text models and no Markdown hovers; the fix offered by npm is a downgrade to 0.53, which lacks the 0.56 ESM entry points. Checked again with the next Monaco update.
- Upgrading Monaco needs a new check of the internal parts we read (`getLineChanges`, `getDiffComputationResult().quitEarly`).

## How to reverse

Say "replace Monaco" (for example with CodeMirror 6): remove `monaco-editor`, `src/diff/`, and the Monaco parts of `DiffViewer.tsx`; put back `style-src 'self'` alone in `src-tauri/tauri.conf.json`. Keeping Monaco with the strict CSP is not possible in 0.58.0.
