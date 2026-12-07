// @vitest-environment happy-dom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { CommitList } from "../../app/commitList";
import { createHistoryStore, type HistoryDeps } from "../../app/history";
import type { Commit, HistorySession } from "../../services/types";
import CommitTable from "./CommitTable";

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
