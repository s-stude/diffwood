# ADR-005: Commit range comparison, checked by Git

- **Date:** 2026-12-13
- **Status:** accepted
- **Who decided:** user (range diff, adjacent rows only, oldest merge compared with its first parent); agent and Codex peer review (the Git check, the empty tree, the error code)
- **Related:** `docs/plans/completed/multi-commit-diff.md`; peer chat chat-000 msg-002, msg-004

## Context

The user selects adjacent rows of one History pane and sees one diff for them. The History list is `git log --topo-order <tip>`, so adjacent rows can belong to two lanes. A rule on the loaded `parents` in the frontend was wrong in both directions: Codex found one graph where it refused a valid selection and one where it accepted a selection with a hidden commit. Also, `diff-tree --root <oid>` compares a non-root commit with its parent, so it cannot give the diff from the empty tree.

## Decision

- `get_commit_details` takes an optional `range: { oldest, commits }` (selected OIDs, newest first). `get_file_diff` takes an optional `range: bool`. Without them the M4 rule stays: the base is a parent of the commit.
- The diff is `diff-tree <base> <newest>`, base = the first parent of `oldest`. A merge as `oldest` is compared with its first parent, like the single-commit drawer.
- The details read checks the selection with Git: no selected commit is a shallow boundary; `merge-base --is-ancestor <oldest> <newest>`; the OIDs of `rev-list --max-count=<n> <newest> ^<oldest>` are exactly the selected commits without `oldest`. Codex checked that this equals `(ancestors(newest) − ancestors(oldest)) ∪ {oldest}` over all 32,768 six-commit graphs. The file diff checks only `--is-ancestor <base> <newest>`.
- A root `oldest` is compared with the empty tree: its OID comes from `hash-object -t tree --stdin` (empty input, nothing is written), so SHA-256 repositories work.
- A selection that fails a check gives the error code `range_invalid`. Git failures, missing objects, timeouts and cancels keep their own codes, so the UI keeps Retry for them.
- New read-only subcommands: `merge-base --is-ancestor`, `rev-list`, `hash-object` without `-w` (ADR-002 list).

## Consequences

A range details read runs up to four more short Git commands. The frontend must send the selected OIDs and key its caches and tabs on them, because the same endpoints can stand for different rows in two histories. The range diff shows the result of the whole range; it cannot show "only the selected commits" of a non-contiguous selection (backlog).

## How to reverse

Say "drop range diffs": remove the `range` arguments; the single-commit path does not depend on them.
