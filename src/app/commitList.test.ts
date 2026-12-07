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

  it("an empty list has no rows and no commits", () => {
    const list = new CommitList();
    expect(list.count).toBe(0);
    expect(list.commitAt(0)).toBeUndefined();
    expect(list.shallow).toBe(false);
  });
});
