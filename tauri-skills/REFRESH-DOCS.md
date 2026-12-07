# Refreshing the Tauri docs and the tauridoc-* skills

How to pull the current docs from https://v2.tauri.app into `docs/`, carry the changes into `skills/tauridoc-*`, and prove nothing drifted or went missing.

## Project layout

| Path | What it is |
|---|---|
| `docs/` | Raw crawl of v2.tauri.app as markdown, one file per page (`/plugin/store/` → `docs/plugin/store.md`). Source of truth for everything else. |
| `docs/_urls.md` | Every crawled URL with its status (`[x]` saved, `[-]` no content/404, `[!]` failed). |
| `docs/TOC.md` | Hand-curated index: one `# <path> — <title>` entry per page with a `File:` link and a description. |
| `skills/tauridoc-*/` | 22 skills. `SKILL.md` + `references/` (verbatim copies of owned pages) + `examples/` / `scripts/` (code taken from the docs). |
| `verify/manifest.json` | Which skill owns which page. Every page is owned by exactly one skill. |
| `verify/AUTHORING_BRIEF.md` | Rules and structure every skill follows. Give it to any agent that writes or edits a skill. |
| `verify/verify_skills.py` | Static checks: coverage, structure, byte-identical references, links, code provenance. |
| `verify/routing.py`, `verify/routing_eval.json` | Routing test: 173 developer questions, one per page, with the skill that should answer each. |
| `tools/crawler/` | The agent-browser crawler (`crawl.mjs`). |
| `tools/refresh.py` | `diff` a new crawl against `docs/`, `apply` it, `sync` pages into skill references. |

Scope of the crawl: every page under `https://v2.tauri.app/` reachable from `/start/`, **excluding** `/blog/`, `/release/` (release notes), `/rss`, the landing page and translations (`/zh-cn/`, `/fr/`, `/es/`, `/it/`, `/ja/`, `/ko/`). Change `EXCLUDE` in `tools/crawler/crawl.mjs` to widen it.

## Prerequisites

- Node.js 18+ and the `agent-browser` CLI on `PATH` (`agent-browser --version`)
- `uv` (runs the verify scripts; it pulls in PyYAML from the inline script metadata)
- `python3`
- Claude Code for the agent-driven steps (TOC entries, skill updates, routing test, content review)
- Recommended: put the project under git (`git init && git add -A && git commit -m "baseline"`) before refreshing, so every change to `docs/`, `references/` and `SKILL.md` shows up in `git diff`

## Step 1 — Crawl into a scratch folder

Never crawl straight into `docs/`; crawl next to it and compare first.

```sh
cd tools/crawler
npm install                      # first time only
node crawl.mjs ../../tmp/docs-new | tee ../../tmp/crawl.log
cd ../..
```

The crawler starts at `/start/`, collects every in-scope link from each page (the sidebar exposes the whole site), and runs 4 parallel browser sessions (`tauri-0` … `tauri-3`). A full run takes a few minutes and ends with a line like `DONE { x: 173, '-': 2 }`.

For every page it keeps only the article body (`.sl-markdown-content`) and converts it with turndown:
- tab groups are written out one after another under bold labels (`**npm**`, `**pnpm**`, …)
- code blocks keep their language and file-name caption
- note boxes become blockquotes
- links and images become absolute URLs
- icons inside tables become their label text (`Full support`, `No support`)
- table cells are flattened to one line, with `|` escaped

Check the result:

```sh
grep -E 'FAIL|no content' tmp/crawl.log          # failures and skipped pages
grep -c '^- \[x\]' tmp/docs-new/_urls.md          # saved pages
```

Re-run if pages failed because of network trouble; crawling is idempotent.

## Step 2 — Sanity-check the crawl

The site's markup can change and silently break extraction. Before trusting the new crawl, spot-check the places that broke during the first build:

```sh
grep -n -A8 '^## Supported Platforms' tmp/docs-new/plugin/store.md    # table rows must read "| windows | Full support | ... |"
grep -n -A6 '| Plugin | Rust Version' tmp/docs-new/plugin.md          # platform matrix must have "Full support"/"No support" cells
grep -c '^```' tmp/docs-new/develop/calling-rust.md                   # code fences present (even number)
grep -n -A10 '^## Using `create-tauri-app`' tmp/docs-new/start/create-project.md   # tab labels (**Bash**, **npm** ...) present
```

Red flags: table rows split over several lines, empty support cells, missing tab labels, code blocks collapsed into one line, pages with only a title. If you see any, open the page with `agent-browser open <url>`, inspect the markup with `agent-browser eval`, and adjust the `EXTRACT` script in `crawl.mjs` before continuing.

## Step 3 — See what changed

```sh
python3 tools/refresh.py diff tmp/docs-new
diff -ru docs tmp/docs-new -x TOC.md -x _urls.md | less   # full content diff
```

`refresh.py diff` prints the added, removed and changed pages with their owning skill, lists the skills to review, and saves the same data to `verify/out/refresh_diff.json`. If only a handful of pages changed, the rest of this guide stays small.

## Step 4 — Update the manifest for added or removed pages

Edit `verify/manifest.json`:
- **Removed page:** delete it from its skill's `docs` array.
- **Added page:** add it to the skill whose `scope` fits best. The split follows the developer's task, not the site's folders; for example, `learn/sidecar-nodejs.md` lives in `tauridoc-resources` and each plugin's JS reference lives next to its plugin guide.
- **New area that doesn't fit any skill** (for example a new official plugin family): add a new `tauridoc-<topic>` entry with `scope` and `docs`, and add it to the "All skills" list at the end of `verify/AUTHORING_BRIEF.md` so other skills can link to it.

## Step 5 — Apply the crawl and sync the skill references

```sh
python3 tools/refresh.py apply tmp/docs-new   # replaces docs/ pages and _urls.md, keeps TOC.md
python3 tools/refresh.py sync                  # copies pages into skills/*/references/ per the manifest
```

`sync` also deletes reference files that the manifest no longer assigns to a skill. For a new skill it creates `skills/<name>/references/`; the `SKILL.md` gets written in step 7.

## Step 6 — Update docs/TOC.md

Every page needs exactly one TOC entry (check A of `verify_skills.py` enforces it). Ask Claude Code:

> Update `docs/TOC.md` for the doc changes listed in `verify/out/refresh_diff.json`. For each added page write a new entry in the same format as the existing ones (`# <path-without-.md> — <title>`, `File: [<path>](<path>)`, blank line, 3–6 sentence description naming the concrete APIs, config keys, commands, permissions and platform notes in the page), placed next to its section. For each changed page, re-read it and rewrite the description only if it no longer matches. Delete entries of removed pages. Do not touch other entries.

## Step 7 — Update the affected skills

Run one agent per group of affected skills (at most 2–3 skills each). Give each agent the brief and the diff:

> Update the Claude skills <skill names> in `skills/`. Follow `verify/AUTHORING_BRIEF.md`. Their references were refreshed from the Tauri docs; the changed, added and removed pages are listed in `verify/out/refresh_diff.json` (see the content diff with `git diff -- skills/<skill>/references` or `diff -ru` against the previous crawl). For each skill: re-read every changed or added reference, then update `SKILL.md` and `examples/`/`scripts/` so that every claim, command, config key, permission identifier, platform-support level, version number and line-number or grep navigation hint matches the new references. Add reference-map entries for new pages and drop entries for removed ones. Keep the description under 1024 characters. Never edit `references/`. Finish when `uv run verify/verify_skills.py` reports 0 errors and 0 warnings for these skills.

For a **new skill**, use the prompt that built the originals:

> Build the Claude skill <name>. Read and follow `verify/AUTHORING_BRIEF.md` exactly. Its owned docs are already in `skills/<name>/references/`. Only write inside that skill directory. Finish only when `verify/verify_skills.py` reports no ERROR or WARN lines for it.

Watch these hot spots:
- `tauridoc-config` and `tauridoc-cli` include **line-number maps** into `reference/config.md` and `reference/cli.md`. Any change to those files makes the line numbers stale; have the agent regenerate them with `grep -n '^### ' references/reference/config.md` and `grep -n '^###' references/reference/cli.md`.
- Plugin skills include a **platform-support column** copied from each plugin's `## Supported Platforms` table and from the matrix in `plugin.md`.
- Several skills report **mistakes in the docs themselves** (invalid JSON in the Qwik and WebdriverIO snippets, the updater Channel snippet that doesn't compile, the wrong clipboard crate name in the migration guide, Stronghold's default permissions missing `remove`). If upstream fixes one, remove the matching warning.

## Step 8 — Verify

### Layer 1: static checks (must be clean)

```sh
uv run verify/verify_skills.py
```

| Check | Guarantees |
|---|---|
| A coverage | every page is owned by exactly one skill; the manifest, `skills/` and `TOC.md` agree |
| B structure | frontmatter passes skill-creator's `quick_validate`, `name` matches the folder, SKILL.md is under 500 lines |
| C references | every owned page is byte-identical in `<skill>/references/` |
| D links | relative links resolve; every reference, example and script is linked from SKILL.md |
| E provenance | at least 80% of code lines in examples/scripts/assets, and at least 60% in SKILL.md code blocks, appear word for word in the skill's references |

The target is `0 errors, 0 warnings`.

### Layer 2: routing test (checks the descriptions)

If pages were added or removed, first update `verify/routing_eval.json`: add one realistic developer question per new page as `{"doc", "expected_skill", "query"}`, written from `TOC.md` without looking at the skills, and delete entries for removed pages. Then:

```sh
uv run verify/routing.py prepare     # writes verify/out/catalog.md (names + descriptions) and verify/out/queries.json
```

> You are a skill router. Read only `verify/out/catalog.md` and `verify/out/queries.json`. For each question pick the single skill you would load, judging only from the descriptions. Write `verify/out/picks.json` as `[{"id": 0, "skill": "tauridoc-..."}, ...]` with one entry per id. Do not open any other project file.

```sh
uv run verify/routing.py score
```

The baseline is **97.1% (168/173)**. For each miss, decide whether the question is genuinely ambiguous or the description lacks a term; add the missing trigger words to the right description (keep it at 1024 characters or fewer), then re-run.

### Layer 3: content review (catches wrong facts)

For each affected skill (group 5–6 per agent):

> Content review of <skills> in `skills/` (rules in `verify/AUTHORING_BRIEF.md`). For each skill, verify every concrete claim in SKILL.md and examples against that skill's own `references/`: commands and flags, package and crate names, config keys, permission identifiers, API signatures, platform statements, versions, defaults and navigation hints. Fix wrong or unsupported statements directly; never edit `references/`; do not remove trigger words from descriptions just because the docs don't use them. Run `uv run verify/verify_skills.py` (must end 0 errors, 0 warnings). Report each fix as old -> new with the proving reference.

The first build found 30 wrong statements across about 1,900 claims, so run this review after every refresh.

## Step 9 — Clean up and record

```sh
rm -rf tmp/docs-new tmp/crawl.log
agent-browser session list            # close any leftover crawler sessions: agent-browser --session tauri-0 close
git add -A && git commit -m "Refresh Tauri docs and skills (<date>)"
```

## Lessons from the first build

- **Check extraction early.** The first crawl deleted every `<svg>`, which silently emptied every plugin support table and `plugin.md`'s platform matrix. It was found only after the skills were written, and fixing it meant a re-crawl plus edits to 7 skills. Step 2 exists because of this.
- **Crawl into a scratch folder, then diff.** A full re-crawl changed 59 pages even though only the extractor had changed. The diff showed that the changes were all table fixes, which made it safe to apply them.
- **Broken upstream links produce junk URLs** (`/reference/config/%3Chttps://…%3E/`) that return 404. The crawler now skips `%3C`/`%3E` paths and 404 titles; still check `_urls.md` for oddities.
- **Keep references verbatim and hash-checked.** Because `references/` never diverges from `docs/`, `sync` plus check C is a complete answer to "are the skills on the current docs?"
- **Decide page ownership in advance.** Writing the manifest before any skill made coverage a mechanical check instead of a judgement call.
- **Write the verification before building.** Layer 1 caught broken links, orphan examples and over-long descriptions while agents were still working, because every builder had to run it before reporting done.
- **Descriptions are for routing, not for facts.** A reviewer removed "vs Electron" from `tauridoc-setup` because the docs never mention Electron, but that is exactly what a newcomer types. Trigger words may go beyond the docs; claims in the body may not.
- **Watch the 1024-character description limit** whenever you add trigger words; trim elsewhere in the same description.
- **The docs contain bugs.** Copy snippets verbatim into `examples/` so provenance holds, and state the fix in SKILL.md, except where the file wouldn't parse (invalid JSON), in which case fix it and say so.
- **Keep the TOC and routing questions independent of the skills.** They were written without looking at the skills, which is what makes the routing score meaningful.
