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

const LICENSE_FILE =
  /^(licen[cs]e|copying|notices?|unlicense|third[-_ ]?party[-_ ]?notices?)([-._].*)?$/i;

// Packages that publish no license file. Each entry is bound to the reviewed version and the exact
// `license` expression of the package, so an update or a license change stops the script for a new
// review. `from` names a package of the same build whose file (`file`) has the text used; the text
// must contain `marker`. `upstream` is where the package declares its license (for the reader).
// An entry for a package that is no longer in the build is an error.
const MIT = {
  license: "MIT",
  from: "crate:serde",
  file: /^LICENSE-MIT$/,
  marker: "Permission is hereby granted",
};
const OBJC2 =
  "https://github.com/madsmtm/objc2 (LICENSE.md: Zlib OR Apache-2.0 OR MIT, MIT for some crates)";
const TAURI_PLUGINS = "https://github.com/tauri-apps/plugins-workspace (MIT OR Apache-2.0)";
export const FALLBACKS = {
  "crate:alloc-stdlib": {
    version: "0.3.0",
    spdx: "BSD-3-Clause",
    license: "BSD-3-Clause",
    from: "crate:alloc-no-stdlib",
    file: /^LICENSE$/,
    marker: "Redistribution and use in source and binary forms",
    upstream: "https://github.com/dropbox/rust-alloc-no-stdlib (same author and repository)",
  },
  "crate:block2": { ...MIT, version: "0.6.2", spdx: "MIT", upstream: OBJC2 },
  "crate:dispatch2": {
    ...MIT,
    version: "0.3.1",
    spdx: "Zlib OR Apache-2.0 OR MIT",
    upstream: OBJC2,
  },
  "crate:objc2": { ...MIT, version: "0.6.5", spdx: "MIT", upstream: OBJC2 },
  "crate:objc2-app-kit": {
    ...MIT,
    version: "0.3.2",
    spdx: "Zlib OR Apache-2.0 OR MIT",
    upstream: OBJC2,
  },
  "crate:objc2-core-foundation": {
    ...MIT,
    version: "0.3.2",
    spdx: "Zlib OR Apache-2.0 OR MIT",
    upstream: OBJC2,
  },
  "crate:objc2-core-graphics": {
    ...MIT,
    version: "0.3.2",
    spdx: "Zlib OR Apache-2.0 OR MIT",
    upstream: OBJC2,
  },
  "crate:objc2-encode": { ...MIT, version: "4.1.0", spdx: "MIT", upstream: OBJC2 },
  "crate:objc2-exception-helper": {
    ...MIT,
    version: "0.1.1",
    spdx: "Zlib OR Apache-2.0 OR MIT",
    upstream: OBJC2,
  },
  "crate:objc2-foundation": { ...MIT, version: "0.3.2", spdx: "MIT", upstream: OBJC2 },
  "crate:objc2-io-surface": {
    ...MIT,
    version: "0.3.2",
    spdx: "Zlib OR Apache-2.0 OR MIT",
    upstream: OBJC2,
  },
  "crate:objc2-quartz-core": {
    ...MIT,
    version: "0.3.2",
    spdx: "Zlib OR Apache-2.0 OR MIT",
    upstream: OBJC2,
  },
  "crate:objc2-uniform-type-identifiers": {
    ...MIT,
    version: "0.3.2",
    spdx: "Zlib OR Apache-2.0 OR MIT",
    upstream: OBJC2,
  },
  "crate:objc2-web-kit": {
    ...MIT,
    version: "0.3.2",
    spdx: "Zlib OR Apache-2.0 OR MIT",
    upstream: OBJC2,
  },
  "crate:selectors": {
    version: "0.41.0",
    spdx: "MPL-2.0",
    license: "MPL-2.0",
    from: "crate:cssparser",
    file: /^LICENSE$/,
    marker: "Mozilla Public License Version 2.0",
    upstream: "https://github.com/servo/stylo (same project as cssparser)",
  },
  // The npm packages of the Tauri plugins ship only LICENSE.spdx; their Rust crates (same
  // repository, same "MIT OR Apache-2.0") have the texts.
  "npm:@tauri-apps/plugin-clipboard-manager": {
    version: "2.5.0",
    spdx: "MIT OR Apache-2.0",
    license: "MIT",
    from: "crate:tauri-plugin-clipboard-manager",
    file: /^LICENSE[_-]MIT$/,
    marker: "Permission is hereby granted",
    upstream: TAURI_PLUGINS,
  },
  "npm:@tauri-apps/plugin-dialog": {
    version: "2.9.0",
    spdx: "MIT OR Apache-2.0",
    license: "MIT",
    from: "crate:tauri-plugin-dialog",
    file: /^LICENSE[_-]MIT$/,
    marker: "Permission is hereby granted",
    upstream: TAURI_PLUGINS,
  },
  "npm:@tauri-apps/plugin-store": {
    version: "2.5.1",
    spdx: "MIT OR Apache-2.0",
    license: "MIT",
    from: "crate:tauri-plugin-store",
    file: /^LICENSE[_-]MIT$/,
    marker: "Permission is hereby granted",
    upstream: TAURI_PLUGINS,
  },
};

// Libraries copied into another package's files. The module path pattern maps to the installed
// package with the same code, bound to its version; that package is then listed with its own files.
export const EMBEDDED = [
  {
    module: /\/monaco-editor\/esm\/vs\/base\/browser\/dompurify\//,
    name: "dompurify",
    version: "3.4.17",
  },
];

// `@license <Name>` headers whose name is not the package's own name, accepted after review.
const SAME_PROJECT = { scheduler: ["React"] };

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
    for (const e of EMBEDDED) {
      if (!e.module.test(id)) continue;
      const dir = join(nodeModules, e.name);
      const version = JSON.parse(readFileSync(join(dir, "package.json"), "utf8")).version;
      if (version !== e.version) {
        throw new Error(`embedded ${e.name}: installed ${version}, reviewed ${e.version}`);
      }
      if (!byDir.has(dir)) byDir.set(dir, { name: e.name, dir });
    }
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
// License and copyright header lines of the bundled source files that are not Microsoft's own
// (Monaco's own files) and not covered by their package's name: they show embedded code.
export function scanSources(moduleIds, nodeModules) {
  const lines = new Map();
  for (const id of moduleIds) {
    const p = packageDirOf(id, nodeModules);
    if (!p) continue;
    const path = id.split("?")[0];
    if (!existsSync(path)) continue;
    const head = readFileSync(path, "utf8").slice(0, 6000);
    for (const m of head.matchAll(/(@license[^\n]*|Copyright[^\n]*)/g)) {
      const line = m[1].replace(/\s*\*\/.*$/, "").trim();
      if (/Microsoft Corporation/.test(line)) continue;
      const key = `${p.name}: ${line}`;
      if (!lines.has(key))
        lines.set(key, { pkg: p.name, line, module: path.slice(path.indexOf(p.name)) });
    }
  }
  return [...lines.values()];
}

export function buildNotices({ productName, js, rust, sources = [] }) {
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
      if (fb && (fb.version !== p.version || fb.spdx !== p.license)) {
        throw new Error(
          `FALLBACKS ${p.key}: reviewed ${fb.version} "${fb.spdx}", build has ${p.version} "${p.license}"`,
        );
      }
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
      const donor = readFileSync(join(source.dir, file), "utf8").trim();
      if (!donor.includes(fb.marker)) {
        throw new Error(`FALLBACKS ${p.key}: ${source.name}/${file} has no "${fb.marker}"`);
      }
      used.add(p.key);
      license = `${p.license} (used: ${fb.license})`;
      const authors = p.authors.length > 0 ? p.authors.join(", ") : "none listed";
      parts = [
        `${p.name} ${p.version} publishes no license file. License declared by the package: ${p.license}; used: ${fb.license}.\n` +
          `Upstream: ${fb.upstream}\nAuthors (package metadata): ${authors}\n` +
          `The ${fb.license} text below is the file ${file} of ${source.name} ${source.version}.\n\n` +
          donor,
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
  // An `@license <Name>` header of another project must be covered: by an EMBEDDED package of
  // that name, by the package's own notice files, or by SAME_PROJECT.
  const norm = (t) => t.toLowerCase().replace(/[^a-z0-9]/g, "");
  const listed = new Set(all.map((p) => norm(p.name)));
  const uncovered = [];
  for (const src of sources) {
    const m = /^@license\s+(\S+)/.exec(src.line);
    if (!m) continue;
    const name = norm(m[1]);
    const pkg = all.find((p) => p.name === src.pkg);
    const own = norm(src.pkg).includes(name) || name.includes(norm(src.pkg));
    const files = pkg
      ? licenseFiles(pkg.dir).map((f) => norm(readFileSync(join(pkg.dir, f), "utf8")))
      : [];
    const ok =
      own ||
      listed.has(name) ||
      files.some((t) => t.includes(name)) ||
      (SAME_PROJECT[src.pkg] ?? []).some((n) => norm(n) === name);
    if (!ok) uncovered.push(`${src.module}: ${src.line}`);
  }
  if (uncovered.length > 0)
    throw new Error(`embedded code without a notice: ${uncovered.join("; ")}`);
  const unused = Object.keys(FALLBACKS).filter((k) => !used.has(k) && byKey.has(k) === false);
  if (unused.length > 0)
    throw new Error(`FALLBACKS has packages that are not in the build: ${unused.join(", ")}`);
  const out = [
    `THIRD-PARTY NOTICES — ${productName}`,
    "",
    `${productName} includes the software and the font listed below. Each package is followed by its`,
    "license and a text id; the license texts follow the list, each one once.",
    "",
    `== Packages (${rows.length}) ==`,
    "",
    ...rows,
    "",
    `== Notices in the bundled source files (${sources.length}) ==`,
    "",
    ...sources.map((x) => `${x.module}: ${x.line}`).sort(),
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
  const moduleIds = JSON.parse(readFileSync(modulesFile, "utf8"));
  const nodeModules = join(root, "node_modules");
  const notices = buildNotices({
    productName: conf.productName,
    js: jsPackages(moduleIds, nodeModules),
    rust: rustPackages(metadata),
    sources: scanSources(moduleIds, nodeModules),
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
