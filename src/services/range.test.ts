import { describe, expect, it } from "vitest";
import type { Commit } from "./types";
import { commitRange, rangeArg, selectionId } from "./range";

const c = (n: string): Commit => ({
  oid: n.repeat(40),
  parents: [],
  author: "",
  time: 0,
  subject: n,
});

describe("range identity", () => {
  it("is stable, has the count, and differs for other rows between the same ends", () => {
    const pair = [c("n").oid, c("o").oid];
    const triple = [c("n").oid, c("x").oid, c("o").oid];
    expect(selectionId(pair)).toBe(selectionId([...pair]));
    expect(selectionId(pair)).toMatch(/^2:[0-9a-f]{16}$/);
    expect(selectionId(triple)).toMatch(/^3:/);
    expect(selectionId(pair)).not.toBe(selectionId(triple));
    expect(selectionId(pair)).not.toBe(selectionId([...pair].reverse()));
  });

  it("commitRange keeps the OIDs newest first and names the oldest", () => {
    const r = commitRange([c("n"), c("x"), c("o")]);
    expect(rangeArg(r)).toEqual({
      oldest: c("o").oid,
      commits: [c("n").oid, c("x").oid, c("o").oid],
    });
    expect(r.id).toBe(selectionId(r.commits));
  });
});
