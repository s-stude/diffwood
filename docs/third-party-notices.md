# Third-party notices

The app bundle ships code and a font whose licenses ask for their notice with each copy: JetBrains Mono (SIL OFL 1.1), Monaco, React and the other JavaScript packages of the build (MIT and similar), and the Rust crates in the executable. All of them are in one text file:

- Source (tracked): `src-tauri/resources/THIRD-PARTY-NOTICES.txt`
- In the app: `Contents/Resources/THIRD-PARTY-NOTICES.txt`, shown by **Help → Third-Party Notices** (works offline).

## How the file is made

`npm run notices` runs `scripts/third-party-notices.mjs` (Node built-ins only):

- JavaScript: the packages of the Vite output. A small hook in `vite.config.ts` writes the module ids of the main bundle and the workers to `dist/.modules.json`; the script maps each id to its package folder and reads `package.json` (`license`) and its `LICENSE*`, `LICENCE*`, `COPYING*`, `NOTICE*` files.
- Rust: `cargo metadata --locked --filter-platform aarch64-apple-darwin`, the normal dependencies of the app crate (no build or dev dependencies), with each crate's `license` field and license files.
- Each package is listed once with its license and a text id; each distinct text is written once.
- Third-party notice files that a package ships (`ThirdPartyNotices.txt`, `NOTICES`) are included with its license files; for example Monaco's file covers Marked, the Node.js `path` library and others that Monaco embeds.
- Embedded copies: the `EMBEDDED` table maps a copied library to its installed package, bound to the reviewed version (today Monaco's DOMPurify copy → `dompurify` 3.4.17, with its own license files).
- The section "Notices in the bundled source files" lists the `@license` and copyright header lines of the bundled source files (not Monaco's own Microsoft headers). An `@license <Name>` header of another project that no listed package, notice file or reviewed `SAME_PROJECT` entry covers stops the script.
- A package with no license file stops the script with its name, unless the `FALLBACKS` table names it. Each entry is bound to the reviewed version and the exact `license` expression of the package (an update or a license change stops the script for a new review), names the upstream declaration, and takes the text from a file of a package in the same build that must contain a marker of that license. The output says that the package has no file, its declared license, the license used, the upstream and the authors as package metadata (not as a copyright line). Today: the `objc2` crates and `block2`, `dispatch2` (MIT, from `serde`'s MIT text), `alloc-stdlib` (BSD-3-Clause, from `alloc-no-stdlib`, same author), `selectors` (MPL-2.0, from `cssparser`, same project), and the npm packages of the Tauri plugins (only `LICENSE.spdx`; MIT text from their Rust crates). An entry for a package that left the build is an error.

## Check in every build

`build.beforeBuildCommand` in `tauri.conf.json` is `npm run build && npm run notices -- --check`: the frontend build writes this build's module list, then the check compares the tracked file with the notices made from it and the current `cargo metadata`, and fails on a difference. Run `npm run notices` and commit the file when a dependency changes.

## App icon

The app icon is the project's own drawing (a fork symbol on a dark tile; source `src-tauri/icons/source/app-icon.svg`). It uses no third-party artwork, so it needs no attribution.
