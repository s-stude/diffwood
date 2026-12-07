import { describe, expect, it } from "vitest";
import { fullDate, shortDate } from "./format";

const at = (y: number, m: number, d: number, h = 12, min = 0, s = 0) =>
  new Date(y, m - 1, d, h, min, s).getTime() / 1000;

describe("shortDate", () => {
  const now = new Date(2026, 11, 7, 18, 0);

  it("shows month and day in the current year", () => {
    expect(shortDate(at(2026, 12, 7), now)).toBe("Dec 7");
    expect(shortDate(at(2026, 1, 1, 0, 0, 0), now)).toBe("Jan 1");
  });

  it("adds the year before the current year", () => {
    expect(shortDate(at(2019, 3, 15), now)).toBe("Mar 15, 2019");
    expect(shortDate(at(2025, 12, 31, 23, 59, 59), now)).toBe("Dec 31, 2025");
  });
});

describe("fullDate", () => {
  it("is the local date and time", () => {
    expect(fullDate(at(2026, 2, 3, 4, 5, 6))).toBe("2026-02-03 04:05:06");
  });
});
