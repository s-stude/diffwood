---
worth: later
added: 2026-12-07
---
# WebContent memory grows by about 130 MB with 51 000 commits loaded

With all 51 000 commits of `tmp/fixtures/history-50k` loaded, the WebContent process uses about +130 MB RSS in a release build (`--features dev-options`) and +133–146 MB in the dev build, against a 3-commit baseline (M2 measured +214 MB before the chunked commit list). The app (Rust) process stays flat. The merge-heavy `tmp/fixtures/graph-wide` (29 691 commits) gives +111 MB (release).

The graph rows are only 1–2 MB of this (`npm run bench:graph`), so the rest is not explained. Commit objects (five strings each), rendering and WebKit's own growth are guesses, not measured.

Surfaced in M3 Task 6 measurements (`docs/plans/completed/m3-graph.md`, Decisions and Deferred; recipe from M2 Task 7). Deferred because M3's memory gate (graph storage ≤ 5 MB) passed and no user-visible problem is known.

Open question that settles the value: what takes the memory. A Web Inspector heap snapshot (or a process memory investigation) with all commits loaded must show whether a smaller commit payload (for example author and subject on demand) would save a meaningful part of it.
