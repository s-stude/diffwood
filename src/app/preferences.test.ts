import { afterEach, describe, expect, it, vi } from "vitest";
import {
  BUDGET_BYTES,
  defaultPreferences,
  defaultRepoPrefs,
  fitBudget,
  jsonBytes,
  MAX_KEY_BYTES,
  parsePreferences,
  pruneRepositories,
  sidebarWidthFor,
  withFolder,
  withRepo,
  type Preferences,
} from "./preferences";

afterEach(() => vi.restoreAllMocks());

const valid = () => ({
  version: 1,
  diffMode: "inline",
  diffWrap: true,
  sidebarWidth: 300,
  drawerWidth: 400,
  repositories: {
    "/r/a": { branchFolders: ["x"], drawerFolders: ["d"], commitFolders: ["c"], allLanes: true },
  },
});

describe("parsePreferences", () => {
  it("reads a valid value", () => {
    const { prefs, newer } = parsePreferences(valid());
    expect(newer).toBe(false);
    expect(prefs).toEqual(valid());
  });

  it("a missing key gives the defaults with no warning", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    expect(parsePreferences(undefined)).toEqual({ prefs: defaultPreferences(), newer: false });
    expect(warn).not.toHaveBeenCalled();
  });

  it.each([
    ["diffMode", "both", "split"],
    ["diffWrap", "on", false],
    ["sidebarWidth", "wide", 240],
    ["drawerWidth", null, 320],
  ] as const)("a wrong %s gets its default, the others stay", (field, bad, fallback) => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { prefs } = parsePreferences({ ...valid(), [field]: bad });
    expect(prefs).toEqual({ ...valid(), [field]: fallback });
    expect(warn).toHaveBeenCalledWith(expect.stringContaining(field));
  });

  it("a wrong repository field gets its default, the others stay", () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const raw = valid();
    const repo = raw.repositories["/r/a"] as Record<string, unknown>;
    repo.branchFolders = "x";
    repo.allLanes = "yes";
    const { prefs } = parsePreferences(raw);
    expect(prefs.repositories["/r/a"]).toEqual({
      branchFolders: ["tags"],
      drawerFolders: ["d"],
      commitFolders: ["c"],
      allLanes: false,
    });
    expect(prefs.diffMode).toBe("inline");
    expect(
      parsePreferences({ ...valid(), repositories: { "/r/b": 5 } }).prefs.repositories,
    ).toEqual({
      "/r/b": defaultRepoPrefs(),
    });
  });

  it("clamps and rounds the widths", () => {
    const p = (sidebarWidth: number, drawerWidth: number) =>
      parsePreferences({ ...valid(), sidebarWidth, drawerWidth }).prefs;
    expect(p(10, 10)).toMatchObject({ sidebarWidth: 180, drawerWidth: 260 });
    expect(p(9999, 9999)).toMatchObject({ sidebarWidth: 420, drawerWidth: 560 });
    expect(p(250.6, 300.4)).toMatchObject({ sidebarWidth: 251, drawerWidth: 300 });
  });

  it("drops keys over the key limit", () => {
    const long = "é".repeat(MAX_KEY_BYTES / 2 + 1);
    const raw = valid();
    raw.repositories["/r/a"].branchFolders = ["ok", long];
    expect(parsePreferences(raw).prefs.repositories["/r/a"].branchFolders).toEqual(["ok"]);
  });

  it("a newer version reads nothing", () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    expect(parsePreferences({ ...valid(), version: 2 })).toEqual({
      prefs: defaultPreferences(),
      newer: true,
    });
  });

  it("a value that is not an object gives the defaults", () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    for (const raw of ["x", 5, [1]]) {
      expect(parsePreferences(raw)).toEqual({ prefs: defaultPreferences(), newer: false });
    }
  });
});

describe("folders and repositories", () => {
  it("withFolder adds at the end, removes, and skips a key over the limit", () => {
    expect(withFolder(["a", "b"], "a", true)).toEqual(["b", "a"]);
    expect(withFolder(["a", "b"], "a", false)).toEqual(["b"]);
    expect(withFolder(["a"], "x".repeat(MAX_KEY_BYTES + 1), true)).toEqual(["a"]);
    expect(withFolder(["a"], "x".repeat(MAX_KEY_BYTES), true)).toHaveLength(2);
  });

  it("only roots in the recent list keep an entry", () => {
    let p = withRepo(defaultPreferences(), "/r/a", { allLanes: true });
    p = withRepo(p, "/r/b", { allLanes: true });
    expect(Object.keys(pruneRepositories(p, ["/r/b"]).repositories)).toEqual(["/r/b"]);
    expect(pruneRepositories(p, ["/r/a", "/r/b"])).toBe(p);
  });
});

// Ten roots, three lists each, filled with UTF-8 keys of up to 1 024 bytes (the plan's fixture).
export function fullPreferences(): Preferences {
  let p = defaultPreferences();
  for (let r = 0; r < 10; r++) {
    const keys = (list: string) =>
      Array.from({ length: 120 }, (_, i) =>
        `${list}/${r}/${i}/ü€😀/`.padEnd(i % 10 === 0 ? 1000 : 60, "ж"),
      );
    p = withRepo(p, `/r/${r}`, {
      branchFolders: keys("b"),
      drawerFolders: keys("d"),
      commitFolders: keys("c"),
    });
  }
  return p;
}

describe("byte budget", () => {
  const recent = Array.from({ length: 10 }, (_, r) => `/r/${r}`);

  it("the full fixture is over the budget and fits after fitBudget", () => {
    const full = fullPreferences();
    expect(jsonBytes(full)).toBeGreaterThan(BUDGET_BYTES);
    const fitted = fitBudget(full, recent, "/r/0");
    expect(jsonBytes(fitted)).toBeLessThanOrEqual(BUDGET_BYTES);
    expect(fitted.repositories["/r/0"]).toEqual(full.repositories["/r/0"]);
  });

  it("empties the least recently opened repository first, never the current one", () => {
    const full = fullPreferences();
    const one = jsonBytes(full.repositories["/r/9"]);
    const budget = jsonBytes(full) - Math.floor(one / 2);
    const fitted = fitBudget(full, recent, "/r/9", budget);
    expect(fitted.repositories["/r/9"]).toEqual(full.repositories["/r/9"]);
    expect(fitted.repositories["/r/8"].branchFolders).toEqual([]);
    expect(fitted.repositories["/r/7"]).toEqual(full.repositories["/r/7"]);
    expect(jsonBytes(fitted)).toBeLessThanOrEqual(budget);
  });

  it("the current repository alone over the budget loses its oldest keys", () => {
    const full = fullPreferences();
    const alone = withRepo(defaultPreferences(), "/r/0", full.repositories["/r/0"]);
    const budget = Math.floor(jsonBytes(alone) / 2);
    const fitted = fitBudget(alone, ["/r/0"], "/r/0", budget);
    expect(jsonBytes(fitted)).toBeLessThanOrEqual(budget);
    for (const list of ["branchFolders", "drawerFolders", "commitFolders"] as const) {
      const before = full.repositories["/r/0"][list];
      const after = fitted.repositories["/r/0"][list];
      expect(after).toEqual(before.slice(before.length - after.length));
    }
  });

  it("parse and load of the full fixture take at most 50 ms", () => {
    const text = JSON.stringify(fitBudget(fullPreferences(), recent, "/r/0"));
    const t0 = performance.now();
    parsePreferences(JSON.parse(text));
    const ms = performance.now() - t0;
    console.info(`[m6] parse ${text.length} chars: ${ms.toFixed(1)} ms`);
    expect(ms).toBeLessThanOrEqual(50);
  });
});

describe("sidebar width", () => {
  it("stays within 180–420 and leaves the main area its minimum", () => {
    expect(sidebarWidthFor(100, 1400, 0)).toBe(180);
    expect(sidebarWidthFor(600, 1400, 0)).toBe(420);
    expect(sidebarWidthFor(400, 1000, 320)).toBe(340);
    expect(sidebarWidthFor(400, 900, 560)).toBe(180);
    expect(sidebarWidthFor(255.4, 1400, 0)).toBe(255);
  });
});
