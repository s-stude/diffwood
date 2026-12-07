/// <reference types="node" />
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { readLog } from "./readLog";

const WT = "tmp/m3-probe/wt";
const SHALLOW = "tmp/m3-probe/shallow/.git/shallow";
const OTHER = "tmp/m3-probe/src/.git";

describe.skipIf(!existsSync(WT) || !existsSync(OTHER))("readLog (benchmark helper)", () => {
  it("marks the boundaries of a linked worktree, whose shallow path is absolute", () => {
    const listed = new Set(readFileSync(SHALLOW, "utf8").split("\n").filter(Boolean));
    const commits = readLog(WT);
    const marked = commits.filter((c) => c.boundary).map((c) => c.oid);
    expect(marked.length).toBeGreaterThan(0);
    expect(new Set(marked)).toEqual(
      new Set(commits.filter((c) => c.parents.length === 0 && listed.has(c.oid)).map((c) => c.oid)),
    );
  });

  it("an inherited GIT_DIR cannot select another repository", () => {
    const plain = readLog(WT);
    const env = { ...process.env, GIT_DIR: OTHER, GIT_WORK_TREE: "tmp/m3-probe/src" };
    expect(readLog(WT, env).map((c) => c.oid)).toEqual(plain.map((c) => c.oid));
  });
});
