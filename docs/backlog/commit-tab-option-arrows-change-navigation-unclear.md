---
worth: yes
where: src/views/commit/CommitView.tsx:227
added: 2026-12-08
---
# ⌥↑ / ⌥↓ in the commit tab seem to do nothing (or the user cannot tell how to use them)

The user tried ⌥↑ / ⌥↓ in the packaged app (M5a user check) and reported: "⌥↑ / ⌥↓ does not work or I do not understand how to use". The keys should go to the previous / next change of the diff (counter `n / N` in the diff header), also from inside the editor; `useCommitKeys` takes them in the capture phase and calls the same step as the ↑ / ↓ buttons next to the counter.

Not yet known which case it is [inferred, not reproduced with real key presses]:
- the handler ignores ⌥ arrows while the focus is in the "Filter files" field (by design), so after a click in the filter nothing happens;
- for a short file all changes are already on screen, so only the counter moves and "nothing happens" visually (`revealLineInCenter` does not scroll);
- the counter starts at `1 / N` without a scroll, so the first ⌥↓ goes to change 2;
- files with 0 changes (mode only, renames without changes) show `0 / 0`;
- macOS or WKWebView may take ⌥↑ / ⌥↓ before the page (unit tests pass in happy-dom only).

Deferred from M5a because the cause needs a real key-press check. A fix likely also needs a visible effect (highlight or scroll to the current change, a cursor on its first line) and a hint (tooltip or the mock's key list).
