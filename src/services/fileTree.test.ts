import { describe, expect, it } from "vitest";
import { buildFileRows, fileKey, fileTitle, segments } from "./fileTree";
import type { ChangedFile } from "./types";

const f = (path: string, extra: Partial<ChangedFile> = {}): ChangedFile => ({
  status: "M",
  path,
  oldKind: "file",
  newKind: "file",
  additions: 1,
  deletions: 0,
  ...extra,
});
const shape = (files: ChangedFile[], collapsed: Set<string> = new Set()) =>
  buildFileRows(files, collapsed).map(
    (r) => `${"  ".repeat(r.depth)}${r.type === "folder" ? "▸" : ""}${r.name}`,
  );

// Three names that decode to the same text "lat�.txt" (Codex tmp/m4-review/path-collision).
const E9 = "6c6174e92e747874";
const FF = "6c6174ff2e747874";
const colliding = [
  f("lat�.txt", { pathBytes: E9 }),
  f("lat�.txt", { pathBytes: FF }),
  f("lat�.txt"),
];

describe("buildFileRows", () => {
  it("lists folders first, then files, both by name", () => {
    expect(shape([f("b.txt"), f("src/z.ts"), f("a.txt"), f("src/a/x.ts"), f("docs/r.md")])).toEqual(
      ["▸docs", "  r.md", "▸src", "  ▸a", "    x.ts", "  z.ts", "a.txt", "b.txt"],
    );
  });

  it("joins a folder chain into one row and splits it when a second child appears", () => {
    expect(shape([f("src/views/history/x.ts")])).toEqual(["▸src/views/history", "  x.ts"]);
    expect(shape([f("src/views/history/x.ts"), f("src/a.ts")])).toEqual([
      "▸src",
      "  ▸views/history",
      "    x.ts",
      "  a.ts",
    ]);
  });

  it("keeps colliding non-UTF-8 names apart, as files and as folders", () => {
    const files = buildFileRows(colliding, new Set());
    expect(files.map((r) => r.name)).toEqual(["lat�.txt", "lat�.txt", "lat�.txt"]);
    expect(new Set(files.map((r) => r.key)).size).toBe(3);
    expect(files.map((r) => r.key).sort()).toEqual(["u:lat�.txt", `x:${E9}`, `x:${FF}`].sort());
    const folders = buildFileRows(
      [
        f("dir�/f.txt", { pathBytes: "646972e92f662e747874" }),
        f("dir�/f.txt", { pathBytes: "646972ff2f662e747874" }),
        f("dir�/f.txt"),
      ],
      new Set(),
    );
    const keys = folders.filter((r) => r.type === "folder").map((r) => r.key);
    expect(keys.sort()).toEqual(["u:dir�", "x:646972e9", "x:646972ff"].sort());
    expect(folders.filter((r) => r.type === "file").map((r) => r.key)).toHaveLength(3);
  });

  it("shows a deleted file a and an added folder a/b both", () => {
    const rows = buildFileRows([f("a", { status: "D" }), f("a/b", { status: "A" })], new Set());
    expect(rows.map((r) => [r.type, r.name, r.key])).toEqual([
      ["folder", "a", "u:a"],
      ["file", "b", "u:a/u:b"],
      ["file", "a", "u:a"],
    ]);
  });

  it("a collapsed folder hides its rows; the key is the same in another commit", () => {
    const one = [f("src/a.ts"), f("src/b.ts"), f("x.ts")];
    const key = buildFileRows(one, new Set())[0].key;
    expect(shape(one, new Set([key]))).toEqual(["▸src", "x.ts"]);
    const two = [f("src/c.ts"), f("src/d.ts")];
    expect(shape(two, new Set([key]))).toEqual(["▸src"]);
  });

  it("segments split raw bytes on / and keep UTF-8 parts as text", () => {
    expect(segments("café/lat�", "636166c3a92f6c6174e9")).toEqual([
      { key: "u:café", name: "café" },
      { key: "x:6c6174e9", name: "lat�" },
    ]);
    expect(fileKey(f("a/b"))).toBe("u:a/u:b");
  });
});

describe("fileTitle", () => {
  it("names the status, the old path, a kind change and a non-UTF-8 name", () => {
    expect(fileTitle(f("b.txt", { status: "R", oldPath: "a.txt" }))).toBe(
      "Renamed: b.txt (from a.txt)",
    );
    expect(fileTitle(f("t", { status: "T", newKind: "symlink" }))).toBe(
      "Type changed: t (file → symbolic link)",
    );
    expect(fileTitle(f("run.sh", { newKind: "exec" }))).toBe(
      "Modified: run.sh (file → executable)",
    );
    expect(fileTitle(colliding[0])).toBe("Modified: lat�.txt (name is not UTF-8)");
  });
});

describe("batch 2 review", () => {
  it("a leading BOM is part of a segment, also when another segment is not UTF-8", () => {
    const withBom = f("\ufeffdir/bad\ufffd.txt", { pathBytes: "efbbbf6469722f626164ff2e747874" });
    const plain = f("dir/bad\ufffd.txt", { pathBytes: "6469722f626164ff2e747874" });
    expect(segments(withBom.path, withBom.pathBytes)[0]).toEqual({
      key: "u:\ufeffdir",
      name: "\ufeffdir",
    });
    expect(fileKey(withBom)).not.toBe(fileKey(plain));
    const rows = buildFileRows([withBom, plain], new Set());
    const folders = rows.filter((r) => r.type === "folder").map((r) => r.key);
    expect(folders.sort()).toEqual(["u:dir", "u:\ufeffdir"].sort());
    const files = rows.filter((r) => r.type === "file").map((r) => r.key);
    expect(new Set(files).size).toBe(2);
  });

  it("a folder collapsed while it branched stays collapsed when it becomes a chain", () => {
    const branching = [f("src/a.ts"), f("src/nested/b.ts")];
    expect(buildFileRows(branching, new Set())[0].key).toBe("u:src");
    const collapsed = new Set(["u:src"]);
    expect(shape([f("src/nested/b.ts")], collapsed)).toEqual(["▸src"]);
    expect(shape([f("src/nested/b.ts")])).toEqual(["▸src/nested", "  b.ts"]);
  });
});
