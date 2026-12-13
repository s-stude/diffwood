// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import { createStore } from "zustand";
import { CommitList } from "../../app/commitList";
import type { HistoryState, HistoryStore } from "../../app/history";
import { createTabsStore, tabBase, activeTab } from "../../app/tabs";
import type { Commit } from "../../services/types";
import { onHistoryKey } from "./useHistoryKeys";

const c = (n: string, parents: string[]): Commit => ({
  oid: n.repeat(40),
  parents,
  author: "Ann",
  time: 0,
  subject: n,
});

function store(rows: Commit[], focus: number, anchor: number | null): HistoryStore {
  const list = CommitList.of(rows);
  return createStore<HistoryState>()(
    () =>
      ({
        list,
        count: rows.length,
        selection: { commit: rows[focus], index: focus },
        rangeAnchor: anchor === null ? null : { commit: rows[anchor], index: anchor },
        drawer: true,
      }) as unknown as HistoryState,
  );
}

const enter = () =>
  ({
    key: "Enter",
    metaKey: false,
    ctrlKey: false,
    altKey: false,
    shiftKey: false,
    defaultPrevented: false,
    target: null,
    preventDefault: vi.fn(),
  }) as unknown as KeyboardEvent;

describe("Enter (docs/plans/completed/multi-commit-diff.md, Task 3)", () => {
  const rows = [c("n", ["x".repeat(40)]), c("x", ["o".repeat(40)]), c("o", ["b".repeat(40)])];

  it("opens the range tab when a range is selected, in either direction", () => {
    for (const [focus, anchor] of [
      [2, 0],
      [0, 2],
    ]) {
      const tabs = createTabsStore();
      onHistoryKey(enter(), store(rows, focus, anchor), tabs);
      const tab = activeTab(tabs.getState())!;
      expect(tab.commit.oid).toBe(rows[0].oid);
      expect(tab.range?.commits).toEqual(rows.map((r) => r.oid));
      expect(tabBase(tab)).toBe("b".repeat(40));
    }
  });

  it("opens the commit tab for one commit", () => {
    const tabs = createTabsStore();
    onHistoryKey(enter(), store(rows, 1, null), tabs);
    expect(tabs.getState().order).toEqual([rows[1].oid]);
    expect(activeTab(tabs.getState())?.range).toBeNull();
  });
});
