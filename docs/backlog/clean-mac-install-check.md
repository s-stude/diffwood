---
worth: soon
where: docs/release-notes.md, src-tauri/src/git/locate.rs
added: 2026-12-09
---
# Install on a clean Mac is not checked (with and without the Command Line Tools)

The roadmap's M6 "Done when" asks: "I can install the `.dmg` on a clean Mac (with and without Command Line Tools) and use the app or see the Git install message." M6 User check 6 was not done before the branch was closed (the user chose to file it here). Plan: `docs/plans/completed/m6-desktop.md` (Design → Clean-Mac check, User check 6).

What is already checked on the development Mac (which has Xcode, so it cannot show the "without Command Line Tools" case): the release build passes `codesign --verify --deep --strict` (ad-hoc signature, hardened runtime), `hdiutil verify`, and a download through a browser plus "Open Anyway" (User check 5). The Git messages come from `src-tauri/src/git/locate.rs`: "Git needs the Xcode Command Line Tools. Run xcode-select --install in Terminal, then open the repository again." and "Git is not installed. …"; `locate.rs` checks `xcode-select -p` before it runs `/usr/bin/git`, so the Apple install dialog must not appear because of the app.

How to check (UTM, free, Apple silicon):

1. Make the files: `npm run release` → `src-tauri/target/release/bundle/dmg/Diffwood_1.0.0_aarch64.dmg`; a small test repository (for example `git init` in a folder under `tmp/`, a few commits on two branches, then `zip -r`). `tmp/` is not in git.
2. UTM → Create → Virtualize → macOS 12+ (UTM downloads the IPSW); 4 cores, 8 GB, 64 GB, network "Shared Network". Finish the macOS setup; `xcode-select -p` must fail (exit 2). Shut down and clone the VM (the clean state).
3. In the VM: `route -n get default | grep gateway` (often `192.168.64.1`). On the host: `python3 -m http.server 8000 --bind <gateway> --directory <folder with the .dmg and the zip>`. In the VM, Safari → `http://<gateway>:8000/`, download both.
4. Install: open the `.dmg`, drag Diffwood to Applications, start it, Done, System Settings → Privacy & Security → Open Anyway (twice), as in `docs/release-notes.md`.
5. Without the Command Line Tools: choose the unzipped repository → the message above, no Apple install dialog from the app.
6. With them: `xcode-select --install` in the VM, open the repository again → History, a commit and a diff work; quit and start → the same repository opens with the saved widths, diff mode and window place.
7. Optional, only if it can really be done: Homebrew Git without the Command Line Tools in a fresh clone (Homebrew's installer usually installs them, so this case counts only if `xcode-select -p` still fails).

Why it waits: it needs a second macOS (a VM or another Mac) and the user's hands (Gatekeeper, the installer); the agent cannot do it.
