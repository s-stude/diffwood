# Verifying the tauridoc-* skills

Source of truth: `docs/` (173 pages crawled from https://v2.tauri.app, index in `docs/TOC.md`, URL list in `docs/_urls.md`).
Scripts need PyYAML; run them with `uv run` (inline script metadata installs it).

Ownership map: `manifest.json` — every doc page belongs to exactly one skill.

## Layer 1 — static checks (`uv run verify/verify_skills.py`)

| Check | What it guarantees |
|---|---|
| A. coverage | every doc page is owned by exactly one skill; `manifest.json`, `skills/` and `TOC.md` agree (no missing/extra skills or pages) |
| B. structure | each `SKILL.md` passes skill-creator's `quick_validate` (frontmatter keys, kebab-case name, description ≤1024 chars, no angle brackets), `name` == folder name, < 500 lines |
| C. references | each owned page is present byte-identical (sha256) in `<skill>/references/<doc path>` |
| D. links | all relative links resolve; every reference, example, script and asset is linked from `SKILL.md` (nothing orphaned or undiscoverable) |
| E. provenance | ≥80% of code lines in `examples/`, `scripts/`, `assets/` (and ≥60% in `SKILL.md` code blocks) appear verbatim in the skill's own references — content comes from the docs, not invention |

Exit code 0 means no errors.

## Layer 2 — routing test (`verify/routing.py`)

`routing_eval.json` holds one realistic developer question per doc page (173), written blind from `TOC.md` without seeing the skills, each tagged with the skill that owns the page.

1. `uv run verify/routing.py prepare` — builds `out/catalog.md` (skill names + descriptions only) and `out/queries.json` (questions without answers).
2. A fresh agent, seeing only the catalog, picks one skill per question → `out/picks.json`.
3. `uv run verify/routing.py score` — accuracy overall and per skill, plus the list of misses. Misses point to descriptions that need better trigger terms (or a page that sits in the wrong skill).

## Layer 3 — content review

A reviewer agent per skill group reads each `SKILL.md` against its references and flags statements, commands, config keys or permission identifiers that are wrong or not supported by the docs.
