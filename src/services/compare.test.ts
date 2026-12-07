import { describe, expect, it } from "vitest";
import { comparisonBase } from "./compare";

describe("comparisonBase", () => {
  it("is null for a root commit", () => {
    expect(comparisonBase([])).toBeNull();
  });

  it("is the parent of a normal commit", () => {
    expect(comparisonBase(["p1"])).toBe("p1");
  });

  it("is the first parent of a merge by default, or the selected one", () => {
    expect(comparisonBase(["p1", "p2"])).toBe("p1");
    expect(comparisonBase(["p1", "p2"], 1)).toBe("p2");
  });

  it("throws for an index out of range", () => {
    expect(() => comparisonBase(["p1", "p2"], 2)).toThrow(RangeError);
    expect(() => comparisonBase(["p1"], -1)).toThrow(RangeError);
    expect(() => comparisonBase([], 1)).toThrow(RangeError);
  });
});
