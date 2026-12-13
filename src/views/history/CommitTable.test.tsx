// @vitest-environment happy-dom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { CommitList } from "../../app/commitList";
import { createHistoryStore, type HistoryDeps, type HistoryStore } from "../../app/history";
import { activeTab, createTabsStore, type TabsStore } from "../../app/tabs";
import type { Commit, HistorySession } from "../../services/types";
import CommitTable from "./CommitTable";
import { scrollFor } from "./rowScroll";
import { useHistoryKeys } from "./useHistoryKeys";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn().mockResolvedValue(false) }));

afterEach(cleanup);

// happy-dom has no layout: give elements a client size so the virtualizer renders rows.
beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, "clientHeight", {
    configurable: true,
    get: () => 600,
  });
  Object.defineProperty(HTMLElement.prototype, "clientWidth", {
    configurable: true,
    get: () => 1200,
  });
});

const never = () => new Promise<never>(() => undefined);
const commit = (i: number, parents = 1): Commit => ({
  oid: `${i.toString(16).padStart(7, "0")}${"0".repeat(33)}`,
  parents: Array.from({ length: parents }, () => "a".repeat(40)),
  author: `Author ${i}`,
  time: 1_700_000_000 + i,
  subject: `subject ${i}`,
});

type State = ReturnType<ReturnType<typeof createHistoryStore>["getState"]>;

function setup({ commits, ...state }: Partial<State> & { commits?: Commit[] }) {
  const deps: HistoryDeps = {
    getBranches: never,
    getRepositoryInfo: never,
    startHistory: never,
    getCommits: vi.fn(never),
    closeHistory: async () => undefined,
    nextIntent: async () => ({ epoch: 1, seq: 1 }),
    setRepositoryInfo: () => undefined,
  };
  const store = createHistoryStore(
    "/r/a",
    1,
    { kind: "branch", name: "main", unborn: false },
    deps,
  );
  const session: HistorySession = { session: { epoch: 1, seq: 1 }, oid: "e".repeat(40) };
  store.setState({
    refs: [
      { full: "refs/heads/main", name: "main", kind: "local", target: "e".repeat(40) },
      { full: "refs/heads/dev", name: "dev", kind: "local", target: "e".repeat(40) },
    ],
    selected: "refs/heads/main",
    session,
    commitsSession: session,
    ...(commits ? { list: CommitList.of(commits), count: commits.length } : {}),
    ...state,
  });
  render(<CommitTable store={store} />);
  return { store, deps };
}

describe("CommitTable", () => {
  it("renders rows from the store with short hash, author and date", async () => {
    setup({ commits: [commit(1), commit(2, 2)], done: true });
    expect(await screen.findByText("subject 1")).toBeTruthy();
    expect(screen.getByText("Author 2")).toBeTruthy();
    expect(screen.getByText("0000001")).toBeTruthy();
    expect(screen.getByText("checked out")).toBeTruthy();
  });

  it("shows the footer and the exact count when done", async () => {
    setup({ commits: [commit(1), commit(2)], done: true });
    expect(await screen.findByText("Start of history")).toBeTruthy();
    expect(screen.getByText("2 commits")).toBeTruthy();
  });

  it("shows N+ while more pages exist, and loads more near the end", () => {
    const { deps } = setup({ commits: [commit(1), commit(2)], done: false });
    expect(screen.getByText("2+ commits")).toBeTruthy();
    expect(screen.queryByText("Start of history")).toBeNull();
    expect(deps.getCommits).toHaveBeenCalledWith({ epoch: 1, seq: 1 }, 2, 500);
  });

  it("browse only for a branch that is not checked out", () => {
    setup({ selected: "refs/heads/dev", commits: [commit(1)], done: true });
    expect(screen.getByText("browse only")).toBeTruthy();
  });

  it("Retry on an error row calls the store", async () => {
    const { store } = setup({
      commits: [commit(1)],
      done: false,
      error: { code: "git_timeout", message: "Git did not answer in 20 seconds." },
    });
    expect(await screen.findByText(/Git did not answer/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(store.getState().error).toBeNull();
    expect(store.getState().count).toBe(0);
    expect(store.getState().loadingCommits).toBe(true);
  });

  it("shows the empty state of an unborn branch and the loading skeleton", () => {
    setup({ commits: [], done: true, emptyText: "No commits yet on main" });
    expect(screen.getByText("No commits yet on main")).toBeTruthy();
    cleanup();
    setup({ commits: [], commitsSession: null, loadingCommits: true });
    expect(screen.getByLabelText("Loading history")).toBeTruthy();
  });

  it("shows the notice and dismisses it", () => {
    const { store } = setup({
      commits: [commit(1)],
      done: true,
      notice: "The branch dev no longer exists.",
    });
    fireEvent.click(screen.getByTitle("Dismiss"));
    expect(store.getState().notice).toBeNull();
  });

  it("a page that makes the graph wider redraws the visible rows at the new width", async () => {
    const { store } = setup({ commits: [commit(1)], done: false });
    const svgOf = async (text: string) =>
      (await screen.findByText(text)).parentElement!.querySelector("svg")!;
    expect((await svgOf("subject 1")).getAttribute("width")).toBe("28");
    const { list } = store.getState();
    act(() => {
      list.append([{ ...commit(2, 2), parents: ["b".repeat(40), "c".repeat(40)] }]);
      store.setState({ count: list.count });
    });
    expect((await svgOf("subject 2")).getAttribute("width")).toBe("56");
    expect((await svgOf("subject 1")).getAttribute("width")).toBe("56");
  });

  it("Show all lanes widens the content past the cut; Fit graph goes back", async () => {
    const wide: Commit = {
      ...commit(1),
      parents: Array.from({ length: 30 }, (_, i) => i.toString(16).padStart(40, "b")),
    };
    const { store } = setup({ commits: [wide], done: true });
    const svg = async () =>
      (await screen.findByText("subject 1")).parentElement!.querySelector("svg")!;
    expect((await svg()).getAttribute("width")).toBe(String(14 + 14 * 16));
    fireEvent.click(screen.getByRole("button", { name: "Show all lanes" }));
    expect(store.getState().allLanes).toBe(true);
    expect((await svg()).getAttribute("width")).toBe(String(14 + 14 * 30));
    const rowsBox = screen.getByTestId("commit-scroller").children[1] as HTMLElement;
    expect(parseInt(rowsBox.style.minWidth)).toBeGreaterThan(1200);
    fireEvent.click(screen.getByRole("button", { name: "Fit graph" }));
    expect((await svg()).getAttribute("width")).toBe(String(14 + 14 * 16));
  });

  it("no toggle while every lane fits", () => {
    setup({ commits: [commit(1)], done: true });
    expect(screen.queryByRole("button", { name: "Show all lanes" })).toBeNull();
  });

  it("the footer says when the history ends at a shallow boundary", async () => {
    setup({ commits: [commit(1)], done: true, shallow: true });
    expect(await screen.findByText("End of available history (shallow clone)")).toBeTruthy();
    expect(screen.queryByText("Start of history")).toBeNull();
  });

  it("shows ref labels: the checked-out branch first with a dot, at most 3, then +N with all names", async () => {
    const oid = commit(1).oid;
    const { store } = setup({ commits: [commit(1), commit(2)], done: true });
    act(() =>
      store.setState({
        refs: [
          { full: "refs/heads/main", name: "main", kind: "local", target: oid },
          { full: "refs/heads/dev", name: "dev", kind: "local", target: oid },
          { full: "refs/remotes/origin/main", name: "origin/main", kind: "remote", target: oid },
          { full: "refs/tags/v1", name: "v1", kind: "tag", target: oid },
          { full: "refs/tags/tree", name: "tree", kind: "tag", target: null },
        ],
      }),
    );
    const main = (await screen.findAllByText("main")).find((e) => e.closest("[data-kind]"))!;
    const cell = main.closest("[title]")!;
    expect(cell.getAttribute("title")).toBe("main, dev, origin/main, v1");
    expect(cell.querySelector("[data-kind=head-branch] [data-testid=head-dot]")).not.toBeNull();
    expect(
      [...cell.querySelectorAll("[data-kind]")].map((e) => e.getAttribute("data-kind")),
    ).toEqual(["head-branch", "local", "remote"]);
    expect(cell.textContent).toContain("+1");
    expect(screen.queryByText("tree")).toBeNull();
  });

  it("after a refresh with a moved branch the label moves to the new commit", async () => {
    const { store } = setup({ commits: [commit(1), commit(2)], done: true });
    const rowOf = async (text: string) => (await screen.findByText(text)).parentElement!;
    const dev = (target: string) => ({
      full: "refs/heads/dev",
      name: "dev",
      kind: "local" as const,
      target,
    });
    act(() => store.setState({ refs: [dev(commit(1).oid)] }));
    expect((await rowOf("subject 1")).textContent).toContain("dev");
    act(() => store.setState({ refs: [dev(commit(2).oid)] }));
    expect((await rowOf("subject 1")).textContent).not.toContain("dev");
    expect((await rowOf("subject 2")).textContent).toContain("dev");
  });

  it("columns use the scroller's width without its scrollbar, also when the scroller mounts later", async () => {
    const proto = HTMLElement.prototype;
    const before = Object.getOwnPropertyDescriptor(proto, "clientWidth")!;
    Object.defineProperty(proto, "clientWidth", {
      configurable: true,
      get(this: HTMLElement) {
        return this.dataset.testid === "commit-scroller" ? 645 : 660;
      },
    });
    try {
      const wide: Commit = {
        ...commit(1),
        parents: Array.from({ length: 40 }, (_, i) => i.toString(16).padStart(40, "b")),
      };
      const { store } = setup({ commits: [], commitsSession: null, loadingCommits: true });
      const graphHeader = () => screen.getByText("Graph").parentElement!;
      act(() => {
        const s = store.getState().session;
        store.setState({
          list: CommitList.of([wide]),
          count: 1,
          commitsSession: s,
          loadingCommits: false,
          done: true,
        });
      });
      await screen.findByText("subject 1");
      // 645 px: Author and Hash hidden, Refs 120, Date 112 → cap 11 (168 px); 660 px would give 12.
      expect(graphHeader().style.width).toBe("168px");
    } finally {
      Object.defineProperty(proto, "clientWidth", before);
    }
  });
});

describe("selection and keys (M4)", () => {
  function Keys({ store }: { store: HistoryStore }) {
    useHistoryKeys(store);
    return <input aria-label="Filter branches" />;
  }
  const many = (n: number) => Array.from({ length: n }, (_, i) => commit(i + 1));
  function keyed(commits: Commit[], done = true) {
    const r = setup({ commits, done });
    cleanup();
    render(
      <>
        <Keys store={r.store} />
        <CommitTable store={r.store} />
      </>,
    );
    return r;
  }
  const rowOf = async (text: string) => (await screen.findByText(text)).closest("[role=row]")!;
  const key = (k: string, init: KeyboardEventInit = {}) =>
    act(() => {
      fireEvent.keyDown(window, { key: k, ...init });
    });

  it("a click marks the row and opens the drawer", async () => {
    const { store } = keyed(many(3));
    fireEvent.click(await rowOf("subject 2"));
    expect(store.getState().selection?.index).toBe(1);
    expect(store.getState().drawer).toBe(true);
    expect((await rowOf("subject 2")).getAttribute("aria-selected")).toBe("true");
    expect((await rowOf("subject 2")).className).toContain("bg-sel");
    expect((await rowOf("subject 1")).getAttribute("aria-selected")).toBe("false");
  });

  it("⇧-click marks every row between; a plain click ends the range", async () => {
    const { store } = keyed(many(5));
    fireEvent.click(await rowOf("subject 2"));
    fireEvent.click(await rowOf("subject 4"), { shiftKey: true });
    const marked = async () => {
      const out: boolean[] = [];
      for (const n of [1, 2, 3, 4, 5])
        out.push((await rowOf(`subject ${n}`)).getAttribute("aria-selected") === "true");
      return out;
    };
    expect(await marked()).toEqual([false, true, true, true, false]);
    expect(store.getState().rangeAnchor?.index).toBe(1);
    fireEvent.click(await rowOf("subject 5"));
    expect(await marked()).toEqual([false, false, false, false, true]);
  });

  it("⇧↓ and ⇧↑ extend the range; plain ↓ moves", async () => {
    const { store } = keyed(many(5));
    fireEvent.click(await rowOf("subject 2"));
    key("ArrowDown", { shiftKey: true });
    key("ArrowDown", { shiftKey: true });
    expect([store.getState().rangeAnchor?.index, store.getState().selection?.index]).toEqual([
      1, 3,
    ]);
    key("ArrowUp", { shiftKey: true });
    expect(store.getState().selection?.index).toBe(2);
    key("ArrowDown");
    expect(store.getState().rangeAnchor).toBeNull();
    expect(store.getState().selection?.index).toBe(3);
  });

  it("↓ marks the next row and scrolls it into view below the header; ↑ at row 0 stays", async () => {
    const { store } = keyed(many(50));
    await rowOf("subject 1");
    key("ArrowUp");
    expect(store.getState().selection?.index).toBe(0);
    key("ArrowUp");
    expect(store.getState().selection?.index).toBe(0);
    act(() => store.getState().selectAt(19));
    const scroller = screen.getByTestId("commit-scroller");
    expect(scroller.scrollTop).toBe(0);
    key("ArrowDown");
    expect(store.getState().selection?.index).toBe(20);
    // Row 20 ends at 28 (header) + 21 × 28 = 616 px; the 600 px view scrolls by 16.
    expect(scroller.scrollTop).toBe(16);
    expect((await rowOf("subject 21")).getAttribute("aria-selected")).toBe("true");
    key("Escape");
    expect(store.getState().drawer).toBe(false);
    expect(store.getState().selection?.index).toBe(20);
  });

  it("keys with Meta, Alt or Ctrl and keys from a text field do nothing; Esc leaves the field", async () => {
    const { store } = keyed(many(3));
    await rowOf("subject 1");
    act(() => store.getState().selectAt(1));
    key("ArrowDown", { metaKey: true });
    key("ArrowDown", { altKey: true });
    key("ArrowDown", { ctrlKey: true });
    expect(store.getState().selection?.index).toBe(1);
    const input = screen.getByLabelText("Filter branches");
    input.focus();
    act(() => {
      fireEvent.keyDown(input, { key: "ArrowDown" });
    });
    expect(store.getState().selection?.index).toBe(1);
    act(() => {
      fireEvent.keyDown(input, { key: "Escape" });
    });
    expect(document.activeElement).not.toBe(input);
    expect(store.getState().drawer).toBe(true);
  });

  it("the selected row keeps its mark after the next page loads", async () => {
    const { store } = keyed(many(3), false);
    act(() => store.getState().selectAt(2));
    const { list } = store.getState();
    act(() => {
      list.append([commit(4), commit(5)]);
      store.setState({ count: list.count });
    });
    expect((await rowOf("subject 3")).getAttribute("aria-selected")).toBe("true");
    expect((await rowOf("subject 4")).getAttribute("aria-selected")).toBe("false");
  });
});

describe("scrollFor", () => {
  it("scrolls up to a row above the view, down to a row below it, and not for a visible row", () => {
    expect(scrollFor(3, 200, 600)).toBe(84);
    expect(scrollFor(10, 0, 600)).toBeNull();
    expect(scrollFor(20, 0, 600)).toBe(16);
    expect(scrollFor(7, 196, 600)).toBeNull();
  });
});

describe("open actions (M5a)", () => {
  function TabKeys({ store, tabs }: { store: HistoryStore; tabs: TabsStore }) {
    useHistoryKeys(store, tabs);
    return <input aria-label="Filter branches" />;
  }
  function opened(n: number) {
    const r = setup({ commits: Array.from({ length: n }, (_, i) => commit(i + 1)), done: true });
    cleanup();
    const tabs = createTabsStore();
    const onOpen = vi.fn((c: Commit) => tabs.getState().open(c));
    render(
      <>
        <TabKeys store={r.store} tabs={tabs} />
        <CommitTable store={r.store} onOpen={onOpen} />
      </>,
    );
    return { ...r, tabs, onOpen };
  }
  const rowOf = async (text: string) => (await screen.findByText(text)).closest("[role=row]")!;
  const key = (k: string, init: KeyboardEventInit = {}) =>
    act(() => {
      fireEvent.keyDown(window, { key: k, ...init });
    });

  it("Page Down / Page Up move by one page (20 visible rows → 19); Home / End go to the ends", async () => {
    const { tabs, store } = opened(60);
    await rowOf("subject 1");
    const at = () => store.getState().selection?.index;
    act(() => store.getState().selectAt(0));
    key("PageDown");
    expect(at()).toBe(19);
    key("PageDown");
    expect(at()).toBe(38);
    act(() => store.getState().selectAt(5));
    key("PageUp");
    expect(at()).toBe(0);
    key("End");
    expect(at()).toBe(59);
    key("Home");
    expect(at()).toBe(0);
    const input = screen.getByLabelText("Filter branches");
    act(() => {
      fireEvent.keyDown(input, { key: "PageDown" });
      fireEvent.keyDown(input, { key: "End" });
    });
    expect(at()).toBe(0);
    act(() => tabs.getState().open(commit(3)));
    key("End");
    key("PageDown");
    expect(at()).toBe(0);
  });

  it("a double-click on a row opens that commit", async () => {
    const { tabs, onOpen, store } = opened(3);
    const row = await rowOf("subject 2");
    fireEvent.click(row);
    fireEvent.doubleClick(row);
    expect(onOpen).toHaveBeenCalledWith(commit(2));
    expect(tabs.getState().active).not.toBe("history");
    expect(activeTab(tabs.getState())?.commit.oid).toBe(commit(2).oid);
    expect(activeTab(tabs.getState())?.fileKey).toBeNull();
    expect(store.getState().selection?.index).toBe(1);
  });

  it("Enter opens the selected commit; with no selection or in a text field it does nothing", async () => {
    const { tabs, store } = opened(3);
    await rowOf("subject 1");
    key("Enter");
    expect(activeTab(tabs.getState())).toBeNull();
    act(() => store.getState().selectAt(2));
    const input = screen.getByLabelText("Filter branches");
    act(() => {
      fireEvent.keyDown(input, { key: "Enter" });
    });
    expect(activeTab(tabs.getState())).toBeNull();
    key("Enter", { metaKey: true });
    expect(activeTab(tabs.getState())).toBeNull();
    key("Enter");
    expect(activeTab(tabs.getState())?.commit.oid).toBe(commit(3).oid);
    expect(tabs.getState().active).not.toBe("history");
  });

  it("Enter on a focused button is the button's; plain Enter still opens (batch 1 review)", async () => {
    const { tabs, store } = opened(3);
    await rowOf("subject 1");
    act(() => store.getState().selectAt(1));
    const clicked = vi.fn();
    render(
      <button type="button" onClick={clicked}>
        Refresh
      </button>,
    );
    const button = screen.getByRole("button", { name: "Refresh" });
    let allowed = true;
    act(() => {
      allowed = fireEvent.keyDown(button, { key: "Enter" });
    });
    expect(allowed).toBe(true);
    expect(activeTab(tabs.getState())).toBeNull();
    const tab = document.createElement("div");
    tab.setAttribute("role", "tab");
    document.body.appendChild(tab);
    act(() => {
      fireEvent.keyDown(tab, { key: "Enter" });
    });
    tab.remove();
    expect(activeTab(tabs.getState())).toBeNull();
    key("Enter");
    expect(activeTab(tabs.getState())?.commit.oid).toBe(commit(2).oid);
  });

  it("↑ ↓ and Esc move the history only while History is active", async () => {
    const { tabs, store } = opened(5);
    await rowOf("subject 1");
    act(() => store.getState().selectAt(2));
    act(() => tabs.getState().open(commit(3)));
    key("ArrowDown");
    key("Escape");
    expect(store.getState().selection?.index).toBe(2);
    expect(store.getState().drawer).toBe(true);
    act(() => tabs.getState().activate("history"));
    key("ArrowDown");
    expect(store.getState().selection?.index).toBe(3);
  });
});
