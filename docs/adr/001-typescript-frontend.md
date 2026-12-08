# ADR-001: Use TypeScript for the frontend

- **Date:** 2026-12-07
- **Status:** accepted
- **Who decided:** user
- **Related:** `docs/plans/completed/roadmap.md` open question 2; `docs/research/idea.md` §10

## Context

`idea.md` §10 lists JavaScript as the frontend language. The roadmap asked again, because the data that goes between Rust and React (refs, commits with parents, changed files, diffs) has a fixed shape. Types find shape errors at build time. The user answered "typescript".

## Decision

The React frontend uses TypeScript (`.ts` / `.tsx`, `strict: true`). The types of IPC payloads are in one module (`src/services/types.ts`) and mirror the Rust `serde` structs. Rejected: plain JavaScript (the `idea.md` default), because errors at the IPC boundary show only at run time.

## Consequences

The Vite template is `react-ts`. File names in `idea.md` §8 change from `.jsx`/`.js` to `.tsx`/`.ts`. The Rust and TypeScript types must stay in sync by hand. A generator (`ts-rs` or `specta`) can come later.

## How to reverse

Say "go back to JavaScript". Rename the files to `.jsx`/`.js`, remove the type annotations and `tsconfig.json`. This costs more after more code exists.
