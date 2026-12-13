import { describe, expect, it, vi } from "vitest";
import type { Commit } from "../services/types";
import { activeTab, createTabsStore, MAX_TABS, TAB_LIMIT_NOTICE, targetTab } from "./tabs";

const commit = (n: number): Commit => ({
  oid: String(n % 10).repeat(39) + String(Math.floor(n / 10)),
  parents: ["a".repeat(40)],
  author: "Ann",
  time: 1_700_000_000,
  subject: `subject ${n}`,
});

const id = (n: number) => commit(n).oid;

describe("tabs", () => {
  it("open adds a tab at the right end, activates it, and keeps the given file", () => {
    const tabs = createTabsStore();
    const s = tabs.getState;
    expect(s()).toMatchObject({ active: "history", order: [], diffMode: "split" });
    s().open(commit(1), { fileKey: "u:a.txt" });
    s().open(commit(2));
    expect(s().order).toEqual([id(1), id(2)]);
    expect(s().active).toBe(id(2));
    expect(s().tabs.get(id(1))).toMatchObject({
      commit: commit(1),
      parent: 0,
      fileKey: "u:a.txt",
      filter: "",
      view: null,
    });
    expect(activeTab(s())?.commit.oid).toBe(id(2));
  });

  it("open of an open OID only activates it; with a file or a parent it sets them", () => {
    const tabs = createTabsStore();
    const s = tabs.getState;
    s().open(commit(1), { fileKey: "u:a.txt" });
    s().setFilter("a");
    s().toggleFolder("u:src");
    s().open(commit(2));
    s().open(commit(1));
    expect(s().order).toEqual([id(1), id(2)]);
    expect(s().active).toBe(id(1));
    expect(activeTab(s())).toMatchObject({ fileKey: "u:a.txt", filter: "a" });
    expect(activeTab(s())?.collapsed.has("u:src")).toBe(true);
    s().open(commit(1), { fileKey: "u:b.txt", parent: 1 });
    expect(activeTab(s())).toMatchObject({ fileKey: "u:b.txt", parent: 1, filter: "a" });
    expect(s().order).toHaveLength(2);
  });

  it("close of the active tab activates the left neighbor; of the leftmost, History", () => {
    const tabs = createTabsStore();
    const s = tabs.getState;
    for (const n of [1, 2, 3]) s().open(commit(n));
    s().close();
    expect(s()).toMatchObject({ active: id(2), order: [id(1), id(2)] });
    s().activate(id(1));
    s().close();
    expect(s()).toMatchObject({ active: "history", order: [id(2)] });
  });

  it("close of an inactive tab keeps the active one; close on History does nothing", () => {
    const tabs = createTabsStore();
    const s = tabs.getState;
    for (const n of [1, 2, 3]) s().open(commit(n));
    s().close(id(1));
    expect(s()).toMatchObject({ active: id(3), order: [id(2), id(3)] });
    s().activate("history");
    s().close();
    s().close("history");
    expect(s()).toMatchObject({ active: "history", order: [id(2), id(3)] });
    s().close("missing");
    expect(s().order).toHaveLength(2);
  });

  it("activateIndex: 1 is History, 2… the commit tabs; a number without a tab does nothing", () => {
    const tabs = createTabsStore();
    const s = tabs.getState;
    for (const n of [1, 2, 3]) s().open(commit(n));
    expect(s().activateIndex(1)).toBe(true);
    expect(s().active).toBe("history");
    expect(s().activateIndex(2)).toBe(true);
    expect(s().active).toBe(id(1));
    expect(s().activateIndex(4)).toBe(true);
    expect(s().active).toBe(id(3));
    expect(s().activateIndex(5)).toBe(false);
    expect(s().activateIndex(9)).toBe(false);
    expect(s().active).toBe(id(3));
  });

  it("the 21st open keeps 20 tabs and sets the notice; existing tabs still activate", () => {
    const tabs = createTabsStore();
    const s = tabs.getState;
    for (let n = 0; n < MAX_TABS; n++) s().open(commit(n));
    expect(s().order).toHaveLength(MAX_TABS);
    expect(s().notice).toBeNull();
    s().open(commit(MAX_TABS));
    expect(s().order).toHaveLength(MAX_TABS);
    expect(s().notice).toBe(TAB_LIMIT_NOTICE);
    expect(s().active).toBe(id(MAX_TABS - 1));
    s().open(commit(3));
    expect(s().active).toBe(id(3));
    s().dismissNotice();
    expect(s().notice).toBeNull();
    s().open(commit(MAX_TABS));
    expect(s().notice).toBe(TAB_LIMIT_NOTICE);
    s().close();
    expect(s().notice).toBeNull();
    s().open(commit(MAX_TABS));
    expect(s().order).toHaveLength(MAX_TABS);
    expect(s().active).toBe(id(MAX_TABS));
  });

  it("the target is the active tab, or the retained tab while History is active", () => {
    const tabs = createTabsStore();
    const s = tabs.getState;
    expect(targetTab(s())).toBeNull();
    s().open(commit(1));
    s().open(commit(2));
    s().activate("history");
    expect(targetTab(s())?.commit.oid).toBe(id(2));
    s().activate(id(1));
    s().activate("history");
    expect(targetTab(s())?.commit.oid).toBe(id(1));
    s().close(id(1));
    expect(targetTab(s())).toBeNull();
    s().activate(id(2));
    s().close();
    expect(s().active).toBe("history");
    expect(targetTab(s())).toBeNull();
  });

  it("closing the retained-and-active tab retains its left neighbor", () => {
    const tabs = createTabsStore();
    const s = tabs.getState;
    s().open(commit(1));
    s().open(commit(2));
    s().close();
    expect(s()).toMatchObject({ active: id(1), retained: id(1) });
  });

  it("file, filter and folders change only the active tab; a file change drops the view", () => {
    const tabs = createTabsStore({ diffMode: "split" });
    const s = tabs.getState;
    s().toggleFolder("u:x");
    s().selectFile("u:a");
    expect(s().order).toHaveLength(0);
    s().open(commit(1));
    s().open(commit(2));
    s().selectFile("u:b");
    s().toggleFolder("u:x");
    expect(s().tabs.get(id(1))).toMatchObject({ fileKey: null });
    expect(s().tabs.get(id(1))?.collapsed.size).toBe(0);
    expect(activeTab(s())?.collapsed.has("u:x")).toBe(true);
    s().activate("history");
    s().selectFile("u:c");
    expect(s().tabs.get(id(2))?.fileKey).toBe("u:b");
  });

  it("the diff mode comes from the options and each change is reported once", () => {
    const onDiffMode = vi.fn();
    const tabs = createTabsStore({ diffMode: "inline", onDiffMode });
    expect(tabs.getState().diffMode).toBe("inline");
    tabs.getState().setDiffMode("inline");
    expect(onDiffMode).not.toHaveBeenCalled();
    tabs.getState().setDiffMode("split");
    expect(onDiffMode).toHaveBeenCalledWith("split");
    expect(createTabsStore().getState().diffMode).toBe("split");
  });

  it("the word wrap comes from the options and each change is reported once", () => {
    const onDiffWrap = vi.fn();
    const tabs = createTabsStore({ diffWrap: true, onDiffWrap });
    expect(tabs.getState().diffWrap).toBe(true);
    tabs.getState().setDiffWrap(true);
    expect(onDiffWrap).not.toHaveBeenCalled();
    tabs.getState().setDiffWrap(false);
    expect(onDiffWrap).toHaveBeenCalledWith(false);
    expect(createTabsStore().getState().diffWrap).toBe(false);
  });

  it("a new tab starts with the saved commit folders; toggles are written through", () => {
    let saved: string[] = [];
    const tabs = createTabsStore({
      commitFolders: () => saved,
      onFolderToggle: (key, collapsed) => {
        saved = collapsed
          ? [...saved.filter((k) => k !== key), key]
          : saved.filter((k) => k !== key);
      },
    });
    const s = tabs.getState;
    s().open(commit(1));
    s().toggleFolder("u:src");
    expect(saved).toEqual(["u:src"]);
    s().open(commit(2));
    expect(activeTab(s())?.collapsed.has("u:src")).toBe(true);
    s().toggleFolder("u:lib");
    expect(s().tabs.get(id(1))?.collapsed.has("u:lib")).toBe(false);
    s().toggleFolder("u:src");
    expect(s().tabs.get(id(1))?.collapsed.has("u:src")).toBe(true);
    expect(activeTab(s())?.collapsed.has("u:src")).toBe(false);
    s().open(commit(3));
    expect([...(activeTab(s())?.collapsed ?? [])]).toEqual(["u:lib"]);
  });
});
