import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  buildNotices,
  FALLBACKS,
  ICON_ATTRIBUTION,
  jsPackages,
  packageDirOf,
} from "./third-party-notices.mjs";

const root = resolve(import.meta.dirname, "..");
const made = [];
afterEach(() => {
  for (const d of made.splice(0)) rmSync(d, { recursive: true, force: true });
});

function fixture(packages) {
  mkdirSync(join(root, "tmp"), { recursive: true });
  const dir = mkdtempSync(join(root, "tmp", "notices-"));
  made.push(dir);
  const nm = join(dir, "node_modules");
  for (const [name, files] of Object.entries(packages)) {
    const p = join(nm, name);
    mkdirSync(p, { recursive: true });
    writeFileSync(
      join(p, "package.json"),
      JSON.stringify({ name, version: "1.0.0", license: "MIT" }),
    );
    for (const [f, text] of Object.entries(files)) writeFileSync(join(p, f), text);
  }
  return nm;
}

describe("third-party notices", () => {
  it("maps module ids to packages, also scoped ones and Vite's helpers", () => {
    expect(packageDirOf("/a/node_modules/react/index.js", "/nm")).toEqual({
      name: "react",
      dir: "/a/node_modules/react",
    });
    expect(packageDirOf("/a/node_modules/x/node_modules/@s/p/a.js", "/nm")?.name).toBe("@s/p");
    expect(packageDirOf("vite/preload-helper.js", "/nm")).toEqual({
      name: "vite",
      dir: "/nm/vite",
    });
    expect(packageDirOf("/a/src/main.tsx", "/nm")).toBeNull();
  });

  it("a package without a license file stops the script with its name", () => {
    const nm = fixture({ good: { LICENSE: "MIT text" }, "no-license": { "README.md": "x" } });
    const js = jsPackages([join(nm, "good/a.js"), join(nm, "no-license/b.js")], nm);
    expect(() => buildNotices({ productName: "X", js, rust: [] })).toThrow(
      /npm:no-license@1\.0\.0/,
    );
  });

  it("lists each package once and each text once", () => {
    const nm = fixture({
      a: { LICENSE: "same" },
      b: { "LICENSE.md": "same" },
      c: { COPYING: "other" },
    });
    const js = jsPackages(
      ["a", "a", "b", "c"].map((p) => join(nm, p, "i.js")),
      nm,
    );
    const fallbackFree = buildNoticesWithoutFallbackCheck(js);
    // "same" (a, b), "other" (c) and the fixture text of the fallback packages
    expect(fallbackFree.match(/^---- text/gm)).toHaveLength(3);
    expect(fallbackFree).toMatch(/^---- text \w+ — a 1\.0\.0, b 1\.0\.0 ----$/m);
    expect(fallbackFree).toContain("a 1.0.0 (npm) — MIT — text");
    expect(fallbackFree).toContain(ICON_ATTRIBUTION);
  });

  it("the tracked file has the font, Monaco, React and Rust texts", () => {
    const text = readFileSync(join(root, "src-tauri/resources/THIRD-PARTY-NOTICES.txt"), "utf8");
    expect(text).toMatch(/SIL OPEN FONT LICENSE/i);
    expect(text).toMatch(/^@fontsource\/jetbrains-mono .* — OFL-1\.1 — text/m);
    expect(text).toMatch(/^monaco-editor .* — MIT — text/m);
    expect(text).toMatch(/^react .* — MIT — text/m);
    expect(text).toMatch(/^tauri .*\(crate\)/m);
    expect(text).toMatch(/^serde .*\(crate\)/m);
    expect(text).toContain("Permission is hereby granted");
  });

  it("the About credits and the notices have the same attribution", () => {
    const menu = readFileSync(join(root, "src-tauri/src/menu.rs"), "utf8");
    const m = /pub const ICON_ATTRIBUTION: &str = "([\s\S]*?)";/.exec(menu);
    expect(m?.[1].replace(/\\\n/g, "")).toBe(ICON_ATTRIBUTION);
  });

  it("every fallback names a source", () => {
    for (const [key, fb] of Object.entries(FALLBACKS)) {
      expect(key).toMatch(/^(npm|crate):/);
      expect(fb.from).toMatch(/^(npm|crate):/);
    }
  });
});

// buildNotices also fails when a FALLBACKS package is missing from the build; the fixture has
// none of them, so it adds them as packages with one shared fixture license text ("fb").
function buildNoticesWithoutFallbackCheck(js) {
  const dirName = (key) => key.replace(/^\w+:/, "fb-").replace("/", "-");
  const nm = fixture(
    Object.fromEntries(Object.keys(FALLBACKS).map((k) => [dirName(k), { LICENSE: "fb" }])),
  );
  const extra = Object.keys(FALLBACKS).map((key) => ({
    key,
    name: key,
    version: "0",
    license: "MIT",
    dir: join(nm, dirName(key)),
    authors: [],
  }));
  return buildNotices({ productName: "X", js: [...js, ...extra], rust: [] });
}
