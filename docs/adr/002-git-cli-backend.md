# ADR-002: Read repositories with the Git command line

- **Date:** 2026-12-07
- **Status:** accepted
- **Who decided:** user
- **Related:** `docs/plans/completed/roadmap.md` open question 3; `docs/research/idea.md` §10 ("Rust + Git CLI")

## Context

The Rust backend can read a repository with the `git` executable or with a library (`gix` or `git2`). `idea.md` §10 proposes the Git CLI. The user answered "git cli".

## Decision

Rust commands run `git` as a child process (`std::process::Command`, `-C <repo root>`, no shell) and parse its output. Only read-only subcommands are used: `rev-parse`, `for-each-ref`, `log`, `show`, `diff-tree`, `cat-file` (and since ADR-005 `merge-base --is-ancestor`, `rev-list`, `hash-object` without `-w`). Output formats use NUL separators (`-z`, `%x00`) so that file names and messages parse safely.

Read-only commands alone do not make a read safe, so every call also has (added 2026-12-07 after the Codex review, chat-000 msg-002):

- no inherited `GIT_*` variables (an inherited `GIT_DIR` / `GIT_WORK_TREE` overrides `-C` and selects another repository — checked by hand);
- `GIT_OPTIONAL_LOCKS=0` (Git skips optional lock-taking work), `GIT_NO_LAZY_FETCH=1` (a read in a partial clone does not fetch and write objects; Git 2.45+, older Git refuses partial clones), `GIT_TERMINAL_PROMPT=0`, `LC_ALL=C`;
- `--no-ext-diff --no-textconv` on diff commands, and blob reads with `cat-file`, without checkout filters; a missing object is shown as "not available", not fetched. Rejected: `git2` (C dependency, libgit2 can differ from the user's Git) and `gix` (API still changes; more code for log and diff).

## Consequences

The app's behaviour matches the user's Git (config, `.mailmap`, rename detection). The Mac must have `git` 2.39+ (Xcode Command Line Tools or Homebrew). A Finder launch has a short `PATH`, so the app finds Git itself (login-shell `PATH`, known install paths, a version check) and shows a clear error if Git is missing or not usable; `/usr/bin/git` without Command Line Tools is detected before it opens Apple's install dialog. The runner keeps the exit status and stderr, so callers can tell an expected non-zero status (for example `symbolic-ref` exit 1 = detached HEAD) from an error. Each call starts a process, so commands must fetch pages of data, not one item per call. Long output (a large `git log`) needs streaming or paging.

## How to reverse

Say "use gix (or git2) instead". The change stays inside `src-tauri/src/git/`, because the Tauri commands and their payload types do not change.
