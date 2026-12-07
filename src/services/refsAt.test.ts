import { describe, expect, it } from "vitest";
import { refsAt } from "./refsAt";
import type { Ref } from "./types";

const A = "a".repeat(40);
const B = "b".repeat(40);
const r = (full: string, kind: Ref["kind"], target: string | null): Ref => ({
  full,
  name: full.replace(/^refs\/(heads|remotes|tags)\//, ""),
  kind,
  target,
});

const refs: Ref[] = [
  r("refs/tags/v1", "tag", A),
  r("refs/remotes/origin/main", "remote", A),
  r("refs/heads/feature", "local", A),
  r("refs/heads/main", "local", A),
  r("refs/tags/tree-tag", "tag", null),
  r("refs/heads/dev", "local", B),
];

describe("refsAt", () => {
  it("orders the checked-out branch first, then local, remote and tags", () => {
    const map = refsAt(refs, { kind: "branch", name: "main", unborn: false });
    expect(map.get(A)?.map((l) => [l.kind, l.name])).toEqual([
      ["head-branch", "main"],
      ["local", "feature"],
      ["remote", "origin/main"],
      ["tag", "v1"],
    ]);
    expect(map.get(B)?.map((l) => l.kind)).toEqual(["local"]);
  });

  it("a detached HEAD gets its own label at head.oid, before other refs", () => {
    const map = refsAt(refs, { kind: "detached", oid: B });
    expect(map.get(B)?.map((l) => [l.kind, l.name])).toEqual([
      ["head", "HEAD"],
      ["local", "dev"],
    ]);
    expect(map.get(A)?.[0].kind).toBe("local");
  });

  it("a tag without a commit has no label", () => {
    const all = [...refsAt(refs, { kind: "detached", oid: B }).values()].flat();
    expect(all.some((l) => l.name === "tree-tag")).toBe(false);
  });
});
