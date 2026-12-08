// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createTabsStore } from "../app/tabs";
import TabBar from "./TabBar";

afterEach(cleanup);

const commit = (parents: number) => ({
  oid: "abcdef0123456789abcdef0123456789abcdef01",
  parents: Array.from({ length: parents }, () => "a".repeat(40)),
  author: "Ann",
  time: 1_700_000_000,
  subject: "Fix the parser",
});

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
    expect(tabs.getState().active).toBe("commit");
    fireEvent.click(screen.getByRole("button", { name: "Close tab" }));
    expect(tabs.getState()).toMatchObject({ active: "history", commit: null });
    expect(screen.getAllByRole("tab")).toHaveLength(1);
  });

  it("without a store shows the History tab", () => {
    render(<TabBar tabs={null} />);
    expect(screen.getByRole("tab").getAttribute("aria-selected")).toBe("true");
  });
});
