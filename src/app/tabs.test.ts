import { describe, expect, it } from "vitest";
import type { Commit } from "../services/types";
import { createTabsStore, type TabsSession } from "./tabs";

const commit = (n: number): Commit => ({
  oid: String(n).repeat(40),
  parents: ["a".repeat(40)],
  author: "Ann",
  time: 1_700_000_000,
  subject: `subject ${n}`,
});

describe("tabs", () => {
  it("open makes the commit tab active with the given file", () => {
    const tabs = createTabsStore();
    expect(tabs.getState()).toMatchObject({ active: "history", commit: null, diffMode: "split" });
    tabs.getState().open(commit(1), "u:a.txt");
    expect(tabs.getState().active).toBe("commit");
    expect(tabs.getState().commit).toMatchObject({
      commit: commit(1),
      fileKey: "u:a.txt",
      filter: "",
    });
  });

  it("another OID replaces the tab and its state; the same OID only activates it", () => {
    const tabs = createTabsStore();
    const s = tabs.getState;
    s().open(commit(1), "u:a.txt");
    s().setFilter("a");
    s().toggleFolder("u:src");
    s().activate("history");
    s().open(commit(1));
    expect(s().active).toBe("commit");
    expect(s().commit).toMatchObject({ fileKey: "u:a.txt", filter: "a" });
    expect(s().commit?.collapsed.has("u:src")).toBe(true);
    s().open(commit(1), "u:b.txt");
    expect(s().commit).toMatchObject({ fileKey: "u:b.txt", filter: "a" });
    s().open(commit(2));
    expect(s().commit).toMatchObject({ commit: commit(2), fileKey: null, filter: "" });
    expect(s().commit?.collapsed.size).toBe(0);
  });

  it("close goes back to History; History cannot activate a missing commit tab", () => {
    const tabs = createTabsStore();
    tabs.getState().activate("commit");
    expect(tabs.getState().active).toBe("history");
    tabs.getState().open(commit(1));
    tabs.getState().close();
    expect(tabs.getState()).toMatchObject({ active: "history", commit: null });
  });

  it("folders toggle and the diff mode is kept per store", () => {
    const tabs = createTabsStore({ diffMode: "split" });
    tabs.getState().toggleFolder("u:x");
    expect(tabs.getState().commit).toBeNull();
    tabs.getState().open(commit(1));
    tabs.getState().toggleFolder("u:x");
    tabs.getState().toggleFolder("u:x");
    expect(tabs.getState().commit?.collapsed.size).toBe(0);
    tabs.getState().setDiffMode("inline");
    tabs.getState().open(commit(2));
    expect(tabs.getState().diffMode).toBe("inline");
  });

  it("the diff mode lasts for the app session, across repository opens", () => {
    const session: TabsSession = { diffMode: "split" };
    const first = createTabsStore(session);
    expect(first.getState().diffMode).toBe("split");
    first.getState().setDiffMode("inline");
    expect(createTabsStore(session).getState().diffMode).toBe("inline");
  });
});
