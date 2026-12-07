import { describe, expect, it } from "vitest";
import { linear } from "../graph/synthetic";
import { CommitList } from "./commitList";

describe("CommitList", () => {
  it("commitAt finds every commit across pages of different sizes", () => {
    const all = linear(100);
    const list = new CommitList();
    let at = 0;
    for (const n of [1, 0, 7, 2, 50, 13, 27]) {
      list.append(all.slice(at, at + n));
      at += n;
    }
    expect(list.count).toBe(100);
    expect(list.rows.length).toBe(100);
    for (let i = 0; i < 100; i++) expect(list.commitAt(i)).toBe(all[i]);
    expect(list.commitAt(-1)).toBeUndefined();
    expect(list.commitAt(100)).toBeUndefined();
    expect(list.toArray()).toEqual(all);
  });

  it("indexOf uses a right hint, scans after a wrong one, and is -1 for an unknown OID", () => {
    const all = linear(30);
    const list = new CommitList();
    list.append(all.slice(0, 10));
    list.append(all.slice(10, 30));
    expect(list.indexOf(all[17].oid, 17)).toBe(17);
    expect(list.indexOf(all[17].oid, 3)).toBe(17);
    expect(list.indexOf(all[17].oid, 99)).toBe(17);
    expect(list.indexOf(all[4].oid)).toBe(4);
    expect(list.indexOf("f".repeat(40), 2)).toBe(-1);
  });

  it("an empty list has no rows and no commits", () => {
    const list = new CommitList();
    expect(list.count).toBe(0);
    expect(list.commitAt(0)).toBeUndefined();
    expect(list.shallow).toBe(false);
  });
});
