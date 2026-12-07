import { describe, expect, it } from "vitest";
import { addRecent, clearRecent, MAX_RECENT, removeRecent } from "./recent";

describe("recent repositories", () => {
  it("adds to the top without duplicates", () => {
    expect(addRecent(["/a", "/b", "/c"], "/b")).toEqual(["/b", "/a", "/c"]);
    expect(addRecent([], "/a")).toEqual(["/a"]);
  });

  it("keeps at most 10 entries", () => {
    const list = Array.from({ length: MAX_RECENT }, (_, i) => `/r${i}`);
    const next = addRecent(list, "/new");
    expect(next).toHaveLength(MAX_RECENT);
    expect(next[0]).toBe("/new");
    expect(next).not.toContain(`/r${MAX_RECENT - 1}`);
  });

  it("removes an entry", () => {
    expect(removeRecent(["/a", "/b"], "/a")).toEqual(["/b"]);
    expect(removeRecent(["/a"], "/x")).toEqual(["/a"]);
  });

  it("clear keeps only the open repository", () => {
    expect(clearRecent("/open")).toEqual(["/open"]);
    expect(clearRecent(null)).toEqual([]);
  });
});
