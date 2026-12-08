---
worth: later
where: src-tauri/src/git/locate.rs
added: 2026-12-08
---
# Timing test of the Git locator fails under load

`git_with_a_background_child_holding_stdout_is_found_in_time` failed once in a full `cargo test` under load (2.76 s against its 2 s limit; 0.22 s alone), in Codex's M5a batch 1 run (`docs/plans/completed/m5a-diff.md`, Deferred). Unknown: whether a wider limit still proves the behavior the test is for.
