# Authoring brief for tauridoc-* skills

Project root: `/Users/ahalilov/Documents/projects/tauri-skills`

We are turning a local mirror of the Tauri v2 docs (`docs/`, index in `docs/TOC.md`) into a family of Claude skills in `skills/tauridoc-*`. The split of doc pages into skills is fixed in `verify/manifest.json` (skill -> scope + owned docs). The owned docs are ALREADY copied verbatim into `skills/<skill>/references/<doc path>`.

Before writing, read the "Skill Writing Guide" part of the skill-creator skill:
`/Users/ahalilov/.claude/plugins/cache/claude-plugins-official/skill-creator/ad30d62cd52a/skills/skill-creator/SKILL.md`
(anatomy, progressive disclosure, description writing, writing style).

## Hard rules (checked by `verify/verify_skills.py`)

1. Never edit, rename or add files under `references/`. They are checksum-verified against `docs/`.
2. `SKILL.md` frontmatter: `name` equal to the directory name; `description` 400–1000 chars, no `<` or `>` characters; only keys `name`, `description` (optionally `license`, `compatibility`, `metadata`, `allowed-tools`).
3. `SKILL.md` must stay under 500 lines (aim for 150–350).
4. `SKILL.md` must link EVERY file in its `references/` using a relative markdown link, e.g. `[references/plugin/store.md](references/plugin/store.md)`, and say when to read it.
5. Every file you create in `examples/`, `scripts/` or `assets/` must be linked from `SKILL.md`.
6. Content must come from the docs. Code in `examples/`, `scripts/`, `assets/` must be copied from code blocks in this skill's references (≥80% of non-comment code lines must appear verbatim in the references; whitespace is normalized). Code blocks in SKILL.md itself should also be taken from the references. You may stitch consecutive snippets together and add a short header comment naming the source doc; do not invent APIs, options or logic.
7. All relative links must resolve.

## What a good tauridoc skill contains

- **description** (primary trigger): what it covers + when to use it, "pushy" as skill-creator recommends. Pack in the words a developer would actually type: API names, macros, config keys, CLI commands, plugin/crate/npm names, platform names, error symptoms. Say it's for Tauri v2.
- **Body**:
  1. One-paragraph overview of the domain.
  2. "Related skills": point to sibling `tauridoc-*` skills (by name) for adjacent topics so the agent can hop (list below).
  3. Core workflow / quick start: the essential steps and the minimal code/config snippets from the docs (install commands, Cargo/npm package names, registration in `lib.rs`, capability permissions, config keys).
  4. Key facts, gotchas, platform differences (mobile vs desktop, Windows/macOS/Linux quirks) drawn from the docs.
  5. "Reference map": a table or list covering every reference file: link + what questions it answers. For references longer than ~300 lines give navigation hints (main headings to grep for, e.g. `grep -n '^## ' references/reference/config.md`).
  6. "Examples" section linking every example file with a one-line purpose.
- **examples/**: verbatim, self-contained, useful code taken from the docs, saved with a real extension (`.rs`, `.ts`, `.json`, `.toml`, `.yml`, `.kt`, `.swift`, `.sh`, ...). Prefer the snippets a developer would copy into a project (command definitions, capability files, config blocks, CI workflows, plugin setup). 3–10 per skill is typical; fewer is fine if the docs have little code.
- **scripts/**: only when the docs contain runnable shell/CLI sequences worth packaging (e.g. install commands, signing/notarization command sequences). Keep them to the commands in the docs.
- **assets/**: only for templates that are used as output files (e.g. a full GitHub Actions workflow, an entitlements plist) if you prefer that over examples/.
- No README, CHANGELOG or other extra files.
- Code style for anything you write: no JSDoc-style comments, no comments stating the obvious.

## Workflow per skill

1. `ls -R skills/<skill>/references` and read EVERY reference fully (Read in chunks for large files; for huge generated API references you may use `grep -n '^#'` for structure plus reading the key sections).
2. Write `SKILL.md`, examples, scripts.
3. Run `python3 verify/verify_skills.py 2>&1 | grep -E '<your skill names>'` from the project root and fix every ERROR and WARN for your skills (ignore other skills; errors about skills lacking SKILL.md that are not yours are expected while others work).
4. Final reply: per skill, a short list of files created and any doc content you deliberately did not surface.

## All skills (for "Related skills" cross-links)

- tauridoc-setup — prerequisites, create-tauri-app, project structure, dev server config, tauri dev
- tauridoc-frontend — Vite, Next.js, Nuxt, Qwik, SvelteKit, Leptos, Trunk integration
- tauridoc-migration — upgrading from Tauri 1.x / 2.0 beta
- tauridoc-architecture — core crates, process model, webview versions, app size, about/governance
- tauridoc-ipc — commands, invoke, events, channels, calling frontend from Rust, managed state, isolation/brownfield
- tauridoc-js-api — @tauri-apps/api core, event, app, path, image, dpi reference
- tauridoc-window-ui — window customization, splashscreen, tray, menus, multiwindow, window/webview/menu/tray JS APIs
- tauridoc-security — permissions, scopes, capabilities, CSP, headers, asset protocol, ACL reference
- tauridoc-config — tauri.conf.json and full config reference
- tauridoc-cli — Tauri CLI commands, env vars, updating dependencies
- tauridoc-resources — bundled resources, sidecars, Node.js sidecar, icons
- tauridoc-debugging — devtools, IDE debuggers, CrabNebula DevTools, Linux graphics issues
- tauridoc-testing — IPC mocking, WebDriver e2e tests, CI
- tauridoc-plugin-development — writing plugins (Rust, JS, Android, iOS), plugin permissions, official plugin list
- tauridoc-distribute — bundling/installers/stores for Linux, macOS, Windows, Android; CrabNebula Cloud; CI pipelines
- tauridoc-code-signing — signing/notarization for macOS, Windows, Linux, iOS, Android
- tauridoc-updater — updater plugin, update signing, update server
- tauridoc-plugins-storage — fs, store, sql, stronghold, persisted-scope plugins
- tauridoc-plugins-network — http, websocket, upload, localhost plugins
- tauridoc-plugins-system — shell, process, os-info, clipboard, notification, dialog, log plugins
- tauridoc-plugins-desktop — opener, deep-link, file associations, single-instance, autostart, global-shortcut, window-state, positioner, cli plugins
- tauridoc-plugins-mobile — barcode-scanner, biometric, geolocation, haptics, nfc plugins
