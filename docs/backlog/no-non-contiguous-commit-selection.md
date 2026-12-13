---
worth: later
where: src/app/history.ts
added: 2026-12-13
---
# Only adjacent History rows can be selected; no ⌘-click spot selection or "selected commits only" diff

The range selection (docs/plans/completed/multi-commit-diff.md) takes adjacent rows of one History pane (⇧-click, ⇧↑ ⇧↓) and shows one range diff, `diff-tree <first parent of oldest> <newest>`. A user cannot ⌘-click commits that are apart, and cannot see the changes of only some commits of a range: Git's set check refuses a selection that leaves out a commit the range brings. One exception is by design: a merge as the oldest selected commit is compared with its first parent, so its merged side is in the diff without being selected (user decision A, ADR-005).

The user chose this scope on 2026-12-13 ("user is able to select a sequence of commits only"). A diff of only the selected commits needs a per-file replay of their changes (cherry-pick style), with conflicts to show; the range diff could not express it.

Unknown that settles the value: whether users ask for spot selection after they use the range selection.
