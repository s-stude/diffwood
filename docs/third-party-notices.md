# Third-party notices

The app bundle ships code and a font whose licenses ask for their notice with each copy: JetBrains Mono (SIL OFL 1.1), Monaco, React and the other JavaScript packages of the build (MIT and similar), and the Rust crates in the executable. All of them are in one text file:

- Source (tracked): `src-tauri/resources/THIRD-PARTY-NOTICES.txt`
- In the app: `Contents/Resources/THIRD-PARTY-NOTICES.txt`, shown by **Help → Third-Party Notices** (works offline).

## How the file is made

`npm run notices` runs `scripts/third-party-notices.mjs` (Node built-ins only):

- JavaScript: the packages of the Vite output. A small hook in `vite.config.ts` writes the module ids of the main bundle and the workers to `dist/.modules.json`; the script maps each id to its package folder and reads `package.json` (`license`) and its `LICENSE*`, `LICENCE*`, `COPYING*`, `NOTICE*` files.
- Rust: `cargo metadata --locked --filter-platform aarch64-apple-darwin`, the normal dependencies of the app crate (no build or dev dependencies), with each crate's `license` field and license files.
- Each package is listed once with its license and a text id; each distinct text is written once.
- A package with no license file stops the script with its name, unless the `FALLBACKS` table names it with a checked source text (same project, or the standard text of the same license). Today: the `objc2` crates and `block2`, `dispatch2` (MIT, from `serde`'s MIT text, with the crate authors as copyright holders), `alloc-stdlib` (BSD-3-Clause, from `alloc-no-stdlib`, same author), `selectors` (MPL-2.0, from `cssparser`, same project), and the npm packages of the Tauri plugins (only `LICENSE.spdx`; MIT text from their Rust crates). An entry for a package that left the build is an error.

## Check in every build

`build.beforeBuildCommand` in `tauri.conf.json` is `npm run build && npm run notices -- --check`: the frontend build writes this build's module list, then the check compares the tracked file with the notices made from it and the current `cargo metadata`, and fails on a difference. Run `npm run notices` and commit the file when a dependency changes.

## App icon

App icon based on the Git Logo by Jason Long, licensed under CC BY 3.0 (https://creativecommons.org/licenses/by/3.0/). Changed: a fork symbol added, colors and shape adapted.

The same text is in the About panel (`menu.rs` `ICON_ATTRIBUTION`), at the top of the notices file, and in the release notes.
