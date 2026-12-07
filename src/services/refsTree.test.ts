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

  it("search: case-insensitive substring, matching sections only, all folders open", () => {
    const rows = buildRows(refs, "MAI", new Set(["local", "remote/origin", "tags"]));
    expect(picture(rows)).toEqual(["§Local 1", "main", "§Remote 1", "▾origin", "  main"]);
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
      "b0",
      "+6 more",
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
