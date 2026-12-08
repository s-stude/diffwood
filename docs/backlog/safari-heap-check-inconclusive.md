---
worth: later
where: tmp/m5b-heap/
added: 2026-12-08
---
# No valid Safari (WebKit) heap measurement of many file loads

In the M5b heap check, two of three Safari Web Inspector exports (at 200 loads and after the close) repeated about 11 000 node IDs with different types, so no live-heap number could be taken from them (`docs/plans/completed/m5b-tabs.md`, Decisions, User check 5; Codex chat-011 msg-015). Only Chromium gave valid data (+1.7 MB over 190 loads, nothing held after the close). The packaged build also has minified class names, and the worker was sampled only once. The user accepted the gap as a limit of M5b. Next step (Codex): first check whether Safari can export a valid graph at all (short run, check unique IDs), then compare equal batches (200 / 400 / 600 loads) in one process and trace any growing group. Unknown that settles it: whether the export defect is in Safari or in the capture, and whether the WebKit heap grows at all. Related: `webcontent-memory-grows-130mb-with-50k-commits.md`.
