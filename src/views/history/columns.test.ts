import { describe, expect, it } from "vitest";
import { AUTHOR, columnsFor, DATE, HASH, MESSAGE_MIN } from "./columns";

const message = (w: number, c: ReturnType<typeof columnsFor>) =>
  w - c.graph - c.refs - DATE - (c.author ? AUTHOR : 0) - (c.hash ? HASH : 0);

describe("columnsFor", () => {
  it.each([660, 760, 860, 1200])("keeps Message at least 240 px at %i px in the fit mode", (w) => {
    for (const lanes of [1, 2, 5, 12, 16, 40, 130]) {
      const c = columnsFor(w, lanes, false);
      expect(message(w, c), `${w} px, ${lanes} lanes`).toBeGreaterThanOrEqual(MESSAGE_MIN);
      expect(c.minWidth).toBeLessThanOrEqual(w);
      expect(c.cap).toBeGreaterThanOrEqual(4);
      expect(c.cap).toBeLessThanOrEqual(16);
    }
  });

  it("at 660 px hides Author and Hash, narrows Refs and cuts at 12 lanes", () => {
    expect(columnsFor(660, 40, false)).toEqual({
      author: false,
      hash: false,
      refs: 120,
      cap: 12,
      graph: 14 + 14 * 12,
      minWidth: 654,
    });
  });

  it("a narrow graph in a wide table keeps every column", () => {
    const c = columnsFor(1200, 2, false);
    expect(c).toMatchObject({ author: true, hash: true, refs: 200, graph: 72 });
  });

  it("hides Author first, then Hash", () => {
    const all = 240 + 112 + 200 + 140 + 84 + 238;
    expect(columnsFor(all, 16, false)).toMatchObject({ author: true, hash: true, cap: 16 });
    expect(columnsFor(all - 1, 16, false)).toMatchObject({ author: false, hash: true });
    expect(columnsFor(all - 141, 16, false)).toMatchObject({ author: false, hash: false });
  });

  it("the all-lanes mode draws every lane and widens the content", () => {
    const c = columnsFor(660, 40, true);
    expect(c.cap).toBe(40);
    expect(c.graph).toBe(14 + 14 * 40);
    expect(c.minWidth).toBeGreaterThan(660);
  });
});
