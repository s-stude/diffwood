#!/usr/bin/env node
// Third-party notices for the app bundle (docs/third-party-notices.md). Node built-ins only.
//
//   npm run notices             writes src-tauri/resources/THIRD-PARTY-NOTICES.txt
//   npm run notices -- --check  fails when the tracked file differs from this build's notices
//
// JS: the packages of the Vite output (dist/.modules.json, written by vite.config.ts). Rust: the
// normal dependencies of the app crate (`cargo metadata`). Every package needs a license file;
// a package without one stops the script, unless FALLBACKS names it with a checked text source.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const LICENSE_FILE = /^(licen[cs]e|copying|notice|unlicense)([-._].*)?$/i;

export const ICON_ATTRIBUTION =
  "App icon based on the Git Logo by Jason Long, licensed under CC BY 3.0 " +
  "(https://creativecommons.org/licenses/by/3.0/). Changed: a fork symbol added, colors and shape adapted.";

// Packages that publish no license file. `from` names another package of the same build whose
// license file has the same license text (same project or the standard text); `copyright` comes
// from the package's own metadata. An entry for a package that is no longer used is an error, so
// the table stays checked.
export const FALLBACKS = {
  "crate:alloc-stdlib": {
    license: "BSD-3-Clause",
    from: "crate:alloc-no-stdlib",
    file: /^LICENSE$/,
  },
  "crate:block2": { license: "MIT", from: "crate:serde", file: /^LICENSE-MIT$/ },
  "crate:dispatch2": { license: "MIT", from: "crate:serde", file: /^LICENSE-MIT$/ },
  "crate:objc2": { license: "MIT", from: "crate:serde", file: /^LICENSE-MIT$/ },
  "crate:objc2-app-kit": { license: "MIT", from: "crate:serde", file: /^LICENSE-MIT$/ },
  "crate:objc2-core-foundation": { license: "MIT", from: "crate:serde", file: /^LICENSE-MIT$/ },
  "crate:objc2-core-graphics": { license: "MIT", from: "crate:serde", file: /^LICENSE-MIT$/ },
  "crate:objc2-encode": { license: "MIT", from: "crate:serde", file: /^LICENSE-MIT$/ },
  "crate:objc2-exception-helper": { license: "MIT", from: "crate:serde", file: /^LICENSE-MIT$/ },
  "crate:objc2-foundation": { license: "MIT", from: "crate:serde", file: /^LICENSE-MIT$/ },
  "crate:objc2-io-surface": { license: "MIT", from: "crate:serde", file: /^LICENSE-MIT$/ },
  "crate:objc2-quartz-core": { license: "MIT", from: "crate:serde", file: /^LICENSE-MIT$/ },
  "crate:objc2-uniform-type-identifiers": {
    license: "MIT",
    from: "crate:serde",
    file: /^LICENSE-MIT$/,
  },
  "crate:objc2-web-kit": { license: "MIT", from: "crate:serde", file: /^LICENSE-MIT$/ },
  "crate:selectors": { license: "MPL-2.0", from: "crate:cssparser", file: /^LICENSE$/ },
  // The npm packages of the Tauri plugins ship only LICENSE.spdx; their Rust crates (same
  // repository, same "MIT OR Apache-2.0") have the texts.
  "npm:@tauri-apps/plugin-clipboard-manager": {
    license: "MIT",
    from: "crate:tauri-plugin-clipboard-manager",
    file: /^LICENSE[_-]MIT$/,
  },
  "npm:@tauri-apps/plugin-dialog": {
    license: "MIT",
    from: "crate:tauri-plugin-dialog",
    file: /^LICENSE[_-]MIT$/,
  },
  "npm:@tauri-apps/plugin-store": {
    license: "MIT",
    from: "crate:tauri-plugin-store",
    file: /^LICENSE[_-]MIT$/,
  },
};

// Module ids of Vite's own helpers, which have no node_modules path.
const BUILD_HELPERS = { "vite/": "vite", "rolldown/": "rolldown" };

export function packageDirOf(id, nodeModules) {
  const m = /^(.*\/node_modules\/)((?:@[^/]+\/)?[^/]+)\//.exec(id);
  if (m) return { name: m[2], dir: m[1] + m[2] };
  for (const [prefix, name] of Object.entries(BUILD_HELPERS)) {
    if (id.startsWith(prefix)) return { name, dir: join(nodeModules, name) };
  }
  return null;
}

function licenseFiles(dir) {
  return readdirSync(dir)
    .filter((f) => LICENSE_FILE.test(f) && !/\.spdx$/i.test(f) && statSync(join(dir, f)).isFile())
    .sort();
}

export function jsPackages(moduleIds, nodeModules) {
  const byDir = new Map();
  for (const id of moduleIds) {
    const p = packageDirOf(id, nodeModules);
    if (p && !byDir.has(p.dir)) byDir.set(p.dir, p);
  }
  return [...byDir.values()].map(({ dir }) => {
    const pkg = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
    return {
      key: `npm:${pkg.name}`,
      name: pkg.name,
      version: pkg.version,
      license: typeof pkg.license === "string" ? pkg.license : (pkg.license?.type ?? "UNKNOWN"),
      dir,
      authors:
        typeof pkg.author === "string" ? [pkg.author] : pkg.author?.name ? [pkg.author.name] : [],
    };
  });
}

// The normal (not build or dev) dependencies of the root crate, for the target platform.
export function rustPackages(metadata) {
  const pkgs = new Map(metadata.packages.map((p) => [p.id, p]));
  const nodes = new Map(metadata.resolve.nodes.map((n) => [n.id, n]));
  const root = metadata.resolve.root;
  const seen = new Set();
  const stack = [root];
  while (stack.length) {
    const id = stack.pop();
    if (seen.has(id)) continue;
    seen.add(id);
    for (const d of nodes.get(id).deps) {
      if (d.dep_kinds.some((k) => k.kind === null)) stack.push(d.pkg);
    }
  }
  seen.delete(root);
  return [...seen].map((id) => {
    const p = pkgs.get(id);
    return {
      key: `crate:${p.name}`,
      name: p.name,
      version: p.version,
      license: p.license ?? "UNKNOWN",
      dir: dirname(p.manifest_path),
      authors: p.authors ?? [],
    };
  });
}

const hash = (text) => createHash("sha256").update(text).digest("hex").slice(0, 12);

// Returns the notices text; throws on a package without a license file and without a fallback.
export function buildNotices({ productName, js, rust }) {
  const all = [...js, ...rust].sort(
    (a, b) => a.key.localeCompare(b.key) || a.version.localeCompare(b.version),
  );
  const byKey = new Map(all.map((p) => [p.key, p]));
  const missing = [];
  const texts = new Map();
  const rows = [];
  const used = new Set();
  for (const p of all) {
    let parts = licenseFiles(p.dir).map((f) => readFileSync(join(p.dir, f), "utf8").trim());
    let license = p.license;
    if (parts.length === 0) {
      const fb = FALLBACKS[p.key];
      const found = fb
        ? all
            .filter((x) => x.key === fb.from)
            .map((x) => ({ x, f: licenseFiles(x.dir).find((f) => fb.file.test(f)) }))
            .find((c) => c.f)
        : undefined;
      const source = found?.x;
      const file = found?.f;
      if (!fb || !source || !file) {
        missing.push(`${p.key}@${p.version}`);
        continue;
      }
      used.add(p.key);
      license = `${p.license} (used: ${fb.license})`;
      const owners = p.authors.length > 0 ? p.authors.join(", ") : `the ${p.name} authors`;
      parts = [
        `Copyright (c) ${owners}\n(the package publishes no license file; the ${fb.license} text below is the one of ${source.name})\n\n` +
          readFileSync(join(source.dir, file), "utf8").trim(),
      ];
    }
    const text = parts.join("\n\n-----\n\n");
    const id = hash(text);
    if (!texts.has(id)) texts.set(id, { text, users: [] });
    texts.get(id).users.push(`${p.name} ${p.version}`);
    rows.push(`${p.name} ${p.version} (${p.key.split(":")[0]}) — ${license} — text ${id}`);
  }
  if (missing.length > 0) {
    throw new Error(`no license file for: ${missing.join(", ")}`);
  }
  const unused = Object.keys(FALLBACKS).filter((k) => !used.has(k) && byKey.has(k) === false);
  if (unused.length > 0)
    throw new Error(`FALLBACKS has packages that are not in the build: ${unused.join(", ")}`);
  const out = [
    `THIRD-PARTY NOTICES — ${productName}`,
    "",
    `${productName} includes the software and the font listed below. Each package is followed by its`,
    "license and a text id; the license texts follow the list, each one once.",
    "",
    "== App icon ==",
    "",
    ICON_ATTRIBUTION,
    "",
    `== Packages (${rows.length}) ==`,
    "",
    ...rows,
    "",
    "== License texts ==",
  ];
  for (const [id, { text, users }] of [...texts.entries()].sort((a, b) =>
    a[0].localeCompare(b[0]),
  )) {
    out.push("", `---- text ${id} — ${users.join(", ")} ----`, "", text);
  }
  return out.join("\n") + "\n";
}

function main() {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const check = process.argv.includes("--check");
  const modulesFile = join(root, "dist/.modules.json");
  if (!existsSync(modulesFile))
    throw new Error("dist/.modules.json is missing: run `npm run build` first");
  const conf = JSON.parse(readFileSync(join(root, "src-tauri/tauri.conf.json"), "utf8"));
  const metadata = JSON.parse(
    execFileSync(
      "cargo",
      [
        "metadata",
        "--format-version",
        "1",
        "--locked",
        "--manifest-path",
        join(root, "src-tauri/Cargo.toml"),
        "--filter-platform",
        "aarch64-apple-darwin",
      ],
      { encoding: "utf8", maxBuffer: 256 * 1024 * 1024 },
    ),
  );
  const notices = buildNotices({
    productName: conf.productName,
    js: jsPackages(JSON.parse(readFileSync(modulesFile, "utf8")), join(root, "node_modules")),
    rust: rustPackages(metadata),
  });
  const target = join(root, "src-tauri/resources/THIRD-PARTY-NOTICES.txt");
  if (!check) {
    writeFileSync(target, notices);
    console.log(`wrote ${target} (${notices.length} characters)`);
    return;
  }
  const tracked = existsSync(target) ? readFileSync(target, "utf8") : "";
  if (tracked === notices) {
    console.log("third-party notices: up to date");
    return;
  }
  const a = tracked.split("\n");
  const b = notices.split("\n");
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  console.error(
    `third-party notices differ at line ${i + 1}:\n  tracked: ${a[i] ?? "(end)"}\n  build:   ${b[i] ?? "(end)"}`,
  );
  console.error("Run `npm run notices` and commit the file.");
  process.exit(1);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (err) {
    console.error(`third-party notices: ${err.message}`);
    process.exit(1);
  }
}
