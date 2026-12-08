import { describe, expect, it } from "vitest";
import { diffNotices, eolKind, formatSize, toLF } from "./diffText";
import type { DiffSide, FileDiff, FileKind, TextEncoding } from "./types";

const side = (
  text: string,
  encoding: TextEncoding = "utf-8",
  kind: FileKind = "file",
): DiffSide => ({
  oid: "a".repeat(40),
  kind,
  size: text.length,
  text,
  encoding,
});
const diff = (old: DiffSide | null, now: DiffSide | null): FileDiff => ({
  state: "text",
  old,
  new: now,
});
const notices = (a: DiffSide | null, b: DiffSide | null, status: "M" | "R" | "T" = "M") =>
  diffNotices(diff(a, b), status);

describe("diff text", () => {
  it("editor lines match the Rust line count (MAX_SIDE_LINES rule)", () => {
    const lines = (t: string) => toLF(t).split("\n").length;
    for (const [t, n] of [
      ["", 1],
      ["a", 1],
      ["a\n", 2],
      ["a\r\n", 2],
      ["a\r", 2],
      ["\r\n\r", 3],
      ["a\r\rb\n\nc\r\n", 6],
      ["\n\r", 3],
    ] as const) {
      expect(lines(t), JSON.stringify(t)).toBe(n);
    }
    expect(lines("x\r".repeat(199_999))).toBe(200_000);
    expect(lines("x\r".repeat(200_000))).toBe(200_001);
    expect(lines("x\r\n".repeat(199_999))).toBe(200_000);
  });

  it("toLF, eolKind and sizes", () => {
    expect(toLF("a\r\nb\rc\n")).toBe("a\nb\nc\n");
    expect(eolKind("a")).toBe("none");
    expect(eolKind("a\r\nb\r\n")).toBe("crlf");
    expect(eolKind("a\nb")).toBe("lf");
    expect(eolKind("a\rb")).toBe("cr");
    expect(eolKind("a\r\nb\n")).toBe("mixed");
    expect([formatSize(10), formatSize(2048), formatSize(12_897_485)]).toEqual([
      "10 B",
      "2.0 KB",
      "12.3 MB",
    ]);
  });

  it("CRLF → LF only: the line-ending notice and no other", () => {
    expect(notices(side("a\r\nb\r\n"), side("a\nb\n"))).toEqual([
      "Only line endings changed: CRLF → LF",
    ]);
  });

  it("an EOL permutation with equal counts is a line-ending change, never 'No text changes'", () => {
    expect(notices(side("a\r\nb\nc\r\nd"), side("a\nb\r\nc\r\nd"))).toEqual([
      "Only line endings changed: mixed → mixed",
    ]);
  });

  it("a text change in a mixed file keeps the neutral notice", () => {
    expect(notices(side("a\r\nb\nc\r\nd"), side("A\r\nb\nc\r\nd"))).toEqual([
      "Mixed line endings (shown as LF)",
    ]);
    expect(notices(side("a\r\nb\r\nc\n"), side("a\r\nB\r\nc\n"))).toEqual([
      "Mixed line endings (shown as LF)",
    ]);
  });

  it("text changes plus a line-ending change", () => {
    expect(notices(side("a\r\nb\r\n"), side("a\nc\n"))).toEqual([
      "Line endings also changed: CRLF → LF",
    ]);
    expect(notices(side("a\nb\n"), side("a\nc\n"))).toEqual([]);
    expect(notices(side("a"), side("a\nc\n"))).toEqual([]);
  });

  it("BOM only, encoding only, empty files added and deleted", () => {
    expect(notices(side("x\n", "utf-8"), side("x\n", "utf-8-bom"))).toEqual([
      "Only the encoding changed: UTF-8 → UTF-8 with BOM",
    ]);
    expect(notices(side("x\n", "utf-8"), side("x\n", "utf-16le"))).toEqual([
      "Only the encoding changed: UTF-8 → UTF-16LE",
    ]);
    expect(notices(null, side(""))).toEqual(["Empty file added"]);
    expect(notices(side(""), null)).toEqual(["Empty file deleted"]);
    expect(notices(null, side("x"))).toEqual([]);
  });

  it("a mode change only and a rename without changes", () => {
    expect(notices(side("x", "utf-8", "file"), side("x", "utf-8", "exec"), "M")).toEqual([
      "Only the file mode changed: file → executable",
    ]);
    expect(notices(side("x", "utf-8", "file"), side("x", "utf-8", "symlink"), "T")).toEqual([
      "Only the file mode changed: file → symbolic link",
    ]);
    expect(notices(side("x"), side("x"), "R")).toEqual(["Renamed without changes"]);
    expect(notices(side("x"), side("x"), "M")).toEqual(["No text changes"]);
  });

  it("Windows-1252 and UTF-16 notices", () => {
    expect(notices(side("café", "windows-1252"), side("cafe", "windows-1252"))).toEqual([
      "Shown as Windows-1252: the file is not valid UTF-8",
    ]);
    expect(notices(null, side("é", "windows-1252"))).toEqual([
      "Shown as Windows-1252: the file is not valid UTF-8",
    ]);
    expect(notices(side("hi", "utf-16le"), side("ho", "utf-16le"))).toEqual([
      "Decoded from UTF-16LE",
    ]);
    expect(notices(side("hi", "utf-8"), side("ho", "utf-16be"))).toEqual([
      "Encoding changed: UTF-8 → UTF-16BE",
    ]);
  });

  it("no notices for other states", () => {
    expect(diffNotices({ state: "binary", old: null, new: null }, "M")).toEqual([]);
  });

  it("encoding notices hold for added, deleted and unchanged files (batch 2 review)", () => {
    expect(notices(null, side("hello", "utf-16le"))).toEqual(["Decoded from UTF-16LE"]);
    expect(notices(side("hello", "utf-16be"), null)).toEqual(["Decoded from UTF-16BE"]);
    expect(notices(side("x", "windows-1252"), side("x", "windows-1252"), "R")).toEqual([
      "Renamed without changes",
      "Shown as Windows-1252: the file is not valid UTF-8",
    ]);
    expect(notices(null, side("", "utf-16le"))).toEqual([
      "Empty file added",
      "Decoded from UTF-16LE",
    ]);
  });
});
