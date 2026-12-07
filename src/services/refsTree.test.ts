import { describe, expect, it } from "vitest";
import { buildRows, matchRange, type TreeRow } from "./refsTree";
import type { Ref, RefKind } from "./types";

const ref = (name: string, kind: RefKind = "local"): Ref => {
  const prefix = { local: "refs/heads/", remote: "refs/remotes/", tag: "refs/tags/" }[kind];
  return { full: prefix + name, name, kind, target: "f".repeat(40) };
};

// A compact picture of the rows: "§Local 3", "▸feat", "  x".
function picture(rows: TreeRow[]): string[] {
  return rows.map((r) => {
    switch (r.type) {
      case "section":
        return `§${r.title} ${r.count}${r.collapsed ? " (closed)" : ""}`;
      case "folder":
        return `${"  ".repeat(r.depth)}${r.collapsed ? "▸" : "▾"}${r.name}`;
      case "ref":
        return `${"  ".repeat(r.depth)}${r.label}`;
      case "more":
        return `+${r.hidden} more`;
    }
  });
}

describe("buildRows", () => {
  const refs = [
    ref("main"),
    ref("feat/b"),
    ref("feat/a"),
    ref("a"),
    ref("a/b"),
    ref("origin/main", "remote"),
    ref("origin/feat/x", "remote"),
    ref("v1", "tag"),
  ];

  it("sorts folders first, then names, with sections and counts", () => {
    expect(picture(buildRows(refs, "", new Set()))).toEqual([
      "§Local 5",
      "▾a",
      "  b",
      "▾feat",
      "  a",
      "  b",
      "a",
      "main",
      "§Remote 2",
      "▾origin",
      "  ▾feat",
      "    x",
      "  main",
      "§Tags 1",
      "v1",
    ]);
  });

  it("collapses sections and folders by key", () => {
    const rows = buildRows(refs, "", new Set(["tags", "local/feat", "remote/origin/feat"]));
    expect(picture(rows)).toEqual([
      "§Local 5",
      "▾a",
      "  b",
      "▸feat",
      "a",
      "main",
      "§Remote 2",
      "▾origin",
      "  ▸feat",
      "  main",
      "§Tags 1 (closed)",
    ]);
  });

  it("search: case-insensitive substring, matching sections only, flat full names", () => {
    const rows = buildRows(refs, "MAI", new Set(["local", "remote/origin", "tags"]));
    expect(picture(rows)).toEqual(["§Local 1", "main", "§Remote 1", "origin/main"]);
    const main = rows.find((r) => r.type === "ref" && r.ref.full === "refs/heads/main");
    expect(main && main.type === "ref" && main.match).toEqual([0, 3]);
  });

  it("no match gives no rows", () => {
    expect(buildRows(refs, "zzz", new Set())).toEqual([]);
  });

  it("shows at most the limit per section and counts the rest", () => {
    const many = Array.from({ length: 7 }, (_, i) => ref(`b${i}`));
    many.push(ref("dir/x"), ref("dir/y"));
    expect(picture(buildRows(many, "", new Set(), 3))).toEqual([
      "§Local 9",
      "▾dir",
      "  x",
      "  y",
      "+7 more",
      "§Remote 0",
      "§Tags 0",
    ]);
  });
});

describe("matchRange", () => {
  it("finds the first case-insensitive match", () => {
    expect(matchRange("Feature/Login", "login")).toEqual([8, 13]);
    expect(matchRange("main", "")).toBeNull();
    expect(matchRange("main", "x")).toBeNull();
  });
});

describe("batch 2 review (Codex chat-002 msg-007)", () => {
  it("folder rows count against the limit, also when collapsed", () => {
    const many = Array.from({ length: 1600 }, (_, i) => ref(`folder${i}/branch`));
    const closed = new Set(many.map((_, i) => `local/folder${i}`));
    const rows = buildRows(many, "", closed, 1000);
    expect(rows.filter((r) => r.type === "folder")).toHaveLength(1000);
    expect(rows.at(-3)).toEqual({ type: "more", key: "local/more", hidden: 600 });
  });

  it("deep paths count every folder row", () => {
    const deep = [ref("a/b/c/d/e"), ref("a/b/c/d/f"), ref("z")];
    const rows = buildRows(deep, "", new Set(), 4);
    expect(picture(rows)).toEqual([
      "§Local 3",
      "▾a",
      "  ▾b",
      "    ▾c",
      "      ▾d",
      "+3 more",
      "§Remote 0",
      "§Tags 0",
    ]);
  });

  it("search results show the full name and mark a match across a slash", () => {
    const rows = buildRows([ref("feat/login"), ref("origin/feat/x", "remote")], "t/lo", new Set());
    expect(picture(rows)).toEqual(["§Local 1", "feat/login"]);
    const hit = rows[1];
    expect(hit.type === "ref" && hit.match).toEqual([3, 7]);
    const prefix = buildRows([ref("feat/login"), ref("feat/x")], "feat/", new Set());
    expect(picture(prefix)).toEqual(["§Local 2", "feat/login", "feat/x"]);
  });
});
