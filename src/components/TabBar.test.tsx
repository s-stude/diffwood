// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createTabsStore, TAB_LIMIT_NOTICE } from "../app/tabs";
import { commitRange } from "../services/range";
import TabBar from "./TabBar";

afterEach(cleanup);

const commit = (parents: number) => ({
  oid: "abcdef0123456789abcdef0123456789abcdef01",
  parents: Array.from({ length: parents }, () => "a".repeat(40)),
  author: "Ann",
  time: 1_700_000_000,
  subject: "Fix the parser",
});

const other = (n: number) => ({ ...commit(1), oid: String(n).repeat(40), subject: `subject ${n}` });

describe("TabBar", () => {
  it("shows History only, then the commit tab with short hash and subject", () => {
    const tabs = createTabsStore();
    render(<TabBar tabs={tabs} />);
    expect(screen.getAllByRole("tab")).toHaveLength(1);
    act(() => tabs.getState().open(commit(2)));
    const [history, tab] = screen.getAllByRole("tab");
    expect(history.getAttribute("aria-selected")).toBe("false");
    expect(tab.getAttribute("aria-selected")).toBe("true");
    expect(tab.textContent).toContain("abcdef0");
    expect(tab.textContent).toContain("Fix the parser");
    fireEvent.click(history);
    expect(tabs.getState().active).toBe("history");
    fireEvent.click(tab);
    expect(tabs.getState().active).toBe(commit(2).oid);
    const close = screen.getByRole("button", { name: "Close tab" });
    expect(close.getAttribute("title")).toBe("Close tab (⌘W)");
    fireEvent.click(close);
    expect(tabs.getState()).toMatchObject({ active: "history", order: [] });
    expect(screen.getAllByRole("tab")).toHaveLength(1);
  });

  it("shows one tab per commit in order; ✕ closes that tab, not the active one", () => {
    const tabs = createTabsStore();
    render(<TabBar tabs={tabs} />);
    act(() => {
      for (const n of [1, 2, 3]) tabs.getState().open(other(n));
    });
    const all = screen.getAllByRole("tab");
    expect(all.map((t) => t.textContent?.slice(0, 7))).toEqual([
      "History",
      "1111111",
      "2222222",
      "3333333",
    ]);
    expect(all[3].getAttribute("aria-selected")).toBe("true");
    const buttons = screen.getAllByRole("button", { name: "Close tab" });
    fireEvent.click(buttons[0]);
    expect(tabs.getState()).toMatchObject({
      active: other(3).oid,
      order: [other(2).oid, other(3).oid],
    });
  });

  it("scrolls the active tab into view", () => {
    const tabs = createTabsStore();
    const seen: string[] = [];
    const proto = HTMLElement.prototype as unknown as { scrollIntoView?: () => void };
    const saved = proto.scrollIntoView;
    proto.scrollIntoView = function (this: HTMLElement) {
      seen.push(this.textContent ?? "");
    };
    try {
      render(<TabBar tabs={tabs} />);
      seen.length = 0;
      act(() => tabs.getState().open(other(1)));
      act(() => tabs.getState().open(other(2)));
      act(() => tabs.getState().activate(other(1).oid));
      expect(seen.map((t) => t.slice(0, 7))).toEqual(["1111111", "2222222", "1111111"]);
      act(() => tabs.setState({ notice: TAB_LIMIT_NOTICE }));
      expect(seen.map((t) => t.slice(0, 7))).toEqual(["1111111", "2222222", "1111111", "1111111"]);
    } finally {
      proto.scrollIntoView = saved;
    }
  });

  it("scrolls History into view when it becomes active (batch 1 review)", () => {
    const tabs = createTabsStore();
    const seen: string[] = [];
    const proto = HTMLElement.prototype as unknown as { scrollIntoView?: () => void };
    const saved = proto.scrollIntoView;
    proto.scrollIntoView = function (this: HTMLElement) {
      seen.push(this.textContent ?? "");
    };
    try {
      render(<TabBar tabs={tabs} />);
      act(() => tabs.getState().open(other(1)));
      seen.length = 0;
      act(() => tabs.getState().activateIndex(1));
      expect(seen).toEqual(["History"]);
      act(() => tabs.setState({ notice: TAB_LIMIT_NOTICE }));
      expect(seen).toEqual(["History", "History"]);
    } finally {
      proto.scrollIntoView = saved;
    }
  });

  it("shows the limit notice with a dismiss button", () => {
    const tabs = createTabsStore();
    render(<TabBar tabs={tabs} />);
    act(() => tabs.setState({ notice: TAB_LIMIT_NOTICE }));
    expect(screen.getByRole("status").textContent).toBe(TAB_LIMIT_NOTICE);
    fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("without a store shows the History tab", () => {
    render(<TabBar tabs={null} />);
    expect(screen.getByRole("tab").getAttribute("aria-selected")).toBe("true");
  });

  describe("middle click", () => {
    const middle = (el: Element) => {
      fireEvent.mouseDown(el, { button: 1 });
      fireEvent.mouseUp(el, { button: 1 });
    };
    const setup = () => {
      const tabs = createTabsStore();
      render(<TabBar tabs={tabs} />);
      act(() => {
        for (const n of [1, 2, 3]) tabs.getState().open(other(n));
      });
      const tab = (n: number) =>
        screen.getAllByRole("tab").find((t) => t.textContent?.startsWith(String(n).repeat(7)))!;
      return { tabs, tab };
    };

    it("closes an inactive tab and the active tab, one tab each", () => {
      const { tabs, tab } = setup();
      expect(tabs.getState().active).toBe(other(3).oid);
      middle(tab(1));
      expect(tabs.getState().order).toEqual([other(2).oid, other(3).oid]);
      expect(tabs.getState().active).toBe(other(3).oid);
      middle(tab(3));
      expect(tabs.getState().order).toEqual([other(2).oid]);
    });

    it("closes the tab when done over its close button", () => {
      const { tabs, tab } = setup();
      const x = tab(2).querySelector("button")!;
      middle(x);
      expect(tabs.getState().order).toEqual([other(1).oid, other(3).oid]);
    });

    it("does nothing on History, for a release without a press, or for the left button", () => {
      const { tabs, tab } = setup();
      middle(screen.getAllByRole("tab")[0]);
      fireEvent.mouseUp(tab(1), { button: 1 });
      fireEvent.mouseDown(tab(1), { button: 1 });
      fireEvent.mouseLeave(tab(1));
      fireEvent.mouseUp(tab(1), { button: 1 });
      expect(tabs.getState().order).toHaveLength(3);
      fireEvent.mouseDown(tab(1), { button: 0 });
      fireEvent.mouseUp(tab(1), { button: 0 });
      fireEvent.click(tab(1));
      expect(tabs.getState().order).toHaveLength(3);
      expect(tabs.getState().active).toBe(other(1).oid);
    });

    it("the middle press does not start the browser's default action", () => {
      const { tab } = setup();
      const e = new MouseEvent("mousedown", { button: 1, bubbles: true, cancelable: true });
      tab(1).dispatchEvent(e);
      expect(e.defaultPrevented).toBe(true);
    });
  });
});

describe("TabBar range tab", () => {
  it("shows the count and both short hashes, inclusive in the title", () => {
    const tabs = createTabsStore();
    render(<TabBar tabs={tabs} />);
    const rows = [other(3), other(2), other(1)];
    act(() =>
      tabs.getState().open(rows[0], { range: { ...commitRange(rows), oldestCommit: rows[2] } }),
    );
    const tab = screen.getAllByRole("tab")[1];
    expect(tab.textContent).toContain("3 commits");
    expect(tab.textContent).toContain("1111111 – 3333333");
    expect(tab.getAttribute("title")).toBe("1111111 – 3333333 (both included)");
  });
});
