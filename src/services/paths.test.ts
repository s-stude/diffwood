import { describe, expect, it } from "vitest";
import { displayPath, splitPath, middleTruncate } from "./paths";

describe("displayPath", () => {
  it("replaces the home folder with ~", () => {
    expect(displayPath("/Users/me/projects/app", "/Users/me")).toBe("~/projects/app");
    expect(displayPath("/Users/me/projects/app", "/Users/me/")).toBe("~/projects/app");
    expect(displayPath("/Users/me", "/Users/me")).toBe("~");
  });

  it("keeps other paths", () => {
    expect(displayPath("/Users/meow/app", "/Users/me")).toBe("/Users/meow/app");
    expect(displayPath("/srv/app", null)).toBe("/srv/app");
  });
});

describe("splitPath and middleTruncate", () => {
  it("splits the folder name from its parent", () => {
    expect(splitPath("~/projects/app")).toEqual({ name: "app", parent: "~/projects" });
    expect(splitPath("/repo")).toEqual({ name: "repo", parent: "/" });
    expect(splitPath("~/a/b/")).toEqual({ name: "b", parent: "~/a" });
    expect(splitPath("~")).toEqual({ name: "~", parent: "" });
  });

  it("keeps the start and the end of a long text", () => {
    expect(middleTruncate("short", 10)).toBe("short");
    expect(middleTruncate("~/Documents/projects/roadmap/worktrees/feat", 21)).toBe(
      "~/Document…trees/feat",
    );
    expect([...middleTruncate("ééééééééééééé", 5)]).toHaveLength(5);
  });
});
