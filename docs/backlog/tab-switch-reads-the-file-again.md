---
worth: later
where: src/app/fileDiff.ts:108
added: 2026-12-08
---
# A tab switch reads its file diff from Git again

Each return to a commit tab runs `get_file_diff` again (65–75 ms in M5a; the whole switch is 247–264 ms in M5b, gate 300 ms). There is no diff cache (M5a Deferred). Unknown that settles it: whether the switch time is a problem for the user with real repositories, against the memory a cache of file texts costs.
