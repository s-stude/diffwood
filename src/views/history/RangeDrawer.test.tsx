// @vitest-environment happy-dom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { writeText } from "@tauri-apps/plugin-clipboard-manager";
import { CommitList } from "../../app/commitList";
import { createDetailsStore, type DetailsStore } from "../../app/details";
import { createHistoryStore, selectedRange, type HistoryDeps } from "../../app/history";
import { commitRange } from "../../services/range";
import type { Commit, CommitDetails } from "../../services/types";
import HistoryDrawer from "./HistoryDrawer";
import RangeDrawer from "./RangeDrawer";
import { useDrawerDetails, useRange } from "./useDrawerDetails";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));
vi.mock("@tauri-apps/plugin-clipboard-manager", () => ({
  writeText: vi.fn().mockResolvedValue(undefined),
}));

afterEach(cleanup);

beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, "clientHeight", {
    configurable: true,
    get: () => 480,
  });
});

const never = () => new Promise<never>(() => undefined);
const BASE = "b".repeat(40);
const hex = (n: number) => n.toString(16);
const commit = (n: number, parent: string): Commit => ({
  oid: hex(n).repeat(40),
  parents: [parent],
  author: n % 2 ? "Ann" : "Bob",
  time: 1_700_000_000 + n,
  subject: `subject ${n}`,
});
// Rows newest first: row i has parent row i + 1; the last row's parent is BASE.
const rows = (n: number) =>
  Array.from({ length: n }, (_, i) => n - i).map((k, i, all) =>
    commit(k, i + 1 < all.length ? hex(all[i + 1]).repeat(40) : BASE),
  );

const details = (oid: string, base: string | null): CommitDetails => ({
  oid,
  parents: [],
  author: { name: "Ann", email: "a@x", time: 1 },
  committer: { name: "Ann", email: "a@x", time: 1 },
  message: "m",
  base,
  files: ["src/a.txt", "b.txt"].map((path) => ({
    status: "M" as const,
    path,
    oldKind: "file" as const,
    newKind: "file" as const,
    additions: 1,
    deletions: 0,
  })),
  totalFiles: 2,
  additions: 2,
  deletions: 0,
  notes: [],
});

function historyStore(list: Commit[], anchor: number, focus: number) {
  const deps: HistoryDeps = {
    getBranches: never,
    getRepositoryInfo: never,
    startHistory: never,
    getCommits: never,
    closeHistory: async () => undefined,
    nextIntent: async () => ({ epoch: 1, seq: 1 }),
    setRepositoryInfo: () => undefined,
  };
  const store = createHistoryStore("/r", 1, { kind: "branch", name: "main", unborn: false }, deps);
  const l = CommitList.of(list);
  store.setState({
    list: l,
    count: list.length,
    selection: { commit: list[focus], index: focus },
    rangeAnchor: { commit: list[anchor], index: anchor },
    drawer: true,
  });
  return store;
}

function detailsStore(): DetailsStore {
  return createDetailsStore("/r", {
    getCommitDetails: never,
    closeDetails: async () => undefined,
    nextIntent: async () => ({ epoch: 1, seq: 1 }),
  });
}

function setup(n: number, opts: { anchor?: number; focus?: number } = {}) {
  const list = rows(n);
  const store = historyStore(list, opts.anchor ?? 0, opts.focus ?? n - 1);
  const range = selectedRange(store.getState())!;
  const cr = commitRange(range.commits);
  const ds = detailsStore();
  const onOpen = vi.fn();
  const view = () =>
    render(
      <RangeDrawer
        store={store}
        details={ds}
        width={320}
        range={range}
        commitRange={cr}
        base={BASE}
        onOpen={onOpen}
      />,
    );
  return { list, store, range, cr, ds, onOpen, view };
}

describe("RangeDrawer (docs/plans/completed/multi-commit-diff.md, Task 4)", () => {
  it("shows the count, both short hashes inclusive, 8 subjects and the rest as a number", () => {
    const { ds, cr, list, view } = setup(10);
    ds.setState({
      key: { oid: list[0].oid, base: BASE, range: cr },
      details: details(list[0].oid, BASE),
      loading: false,
    });
    view();
    expect(screen.getByText("Commit range")).toBeTruthy();
    expect(screen.getByText("10 commits")).toBeTruthy();
    expect(screen.getByText("1111111 – aaaaaaa (both included)")).toBeTruthy();
    expect(screen.getByText("2 authors")).toBeTruthy();
    const subjects = screen.getByTestId("range-subjects").querySelectorAll("li");
    expect(subjects).toHaveLength(9);
    expect(subjects[0].textContent).toContain("subject 10");
    expect(subjects[8].textContent).toBe("and 2 more");
    expect(screen.getByText("Changed files (2)")).toBeTruthy();
    expect(screen.getByText("b.txt")).toBeTruthy();
  });

  it("does not show details of another selection with the same ends", () => {
    const { ds, list, view } = setup(3);
    const other = commitRange([list[0], list[2]]);
    ds.setState({
      key: { oid: list[0].oid, base: BASE, range: other },
      details: details(list[0].oid, BASE),
      loading: false,
    });
    view();
    expect(screen.queryByText("b.txt")).toBeNull();
    expect(screen.getByText("Changed files")).toBeTruthy();
  });

  it("a refused range shows the warning, no Retry, no files and no Open in tab", () => {
    const { ds, cr, list, view } = setup(3);
    ds.setState({
      key: { oid: list[0].oid, base: BASE, range: cr },
      details: null,
      error: {
        code: "range_invalid",
        message: "The selected commits are not one line of history.",
      },
      loading: false,
    });
    view();
    expect(screen.getByText("The selected commits are not one line of history.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Retry" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Open in tab" })).toBeNull();
  });

  it("a Git error keeps Retry", () => {
    const { ds, cr, list, view } = setup(3);
    ds.setState({
      key: { oid: list[0].oid, base: BASE, range: cr },
      details: null,
      error: { code: "git_failed", message: "Git failed." },
      loading: false,
    });
    view();
    expect(screen.getByRole("button", { name: "Retry" })).toBeTruthy();
  });

  it("Open in tab and a file double-click open the range; the copy button copies git diff", async () => {
    const { ds, cr, list, onOpen, view } = setup(3);
    ds.setState({
      key: { oid: list[0].oid, base: BASE, range: cr },
      details: details(list[0].oid, BASE),
      loading: false,
    });
    view();
    fireEvent.click(screen.getByRole("button", { name: "Open in tab" }));
    expect(onOpen).toHaveBeenLastCalledWith();
    fireEvent.doubleClick(screen.getByText("b.txt"));
    expect(onOpen).toHaveBeenLastCalledWith("u:b.txt");
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Copy the git diff command" }));
    });
    expect(writeText).toHaveBeenLastCalledWith(`git diff ${BASE} ${list[0].oid}`);
  });
});

describe("drawer details requests (Task 4)", () => {
  it("a downward selection (focus = oldest row) reads newest, base and the selected OIDs", () => {
    const list = rows(3);
    const store = historyStore(list, 0, 2);
    const ds = detailsStore();
    const show = vi.spyOn(ds.getState(), "show");
    renderHook(() => useDrawerDetails(store, ds, useRange(store)));
    expect(show).toHaveBeenCalledWith(
      list[0].oid,
      BASE,
      expect.objectContaining({ oldest: list[2].oid, commits: list.map((c) => c.oid) }),
    );
  });

  it("an upward selection reads the same key", () => {
    const list = rows(3);
    const store = historyStore(list, 2, 0);
    const ds = detailsStore();
    const show = vi.spyOn(ds.getState(), "show");
    renderHook(() => useDrawerDetails(store, ds, useRange(store)));
    expect(show).toHaveBeenCalledWith(
      list[0].oid,
      BASE,
      expect.objectContaining({ commits: list.map((c) => c.oid) }),
    );
  });

  it("a range back to one commit reads that commit alone", () => {
    const list = rows(3);
    const store = historyStore(list, 0, 2);
    const ds = detailsStore();
    const show = vi.spyOn(ds.getState(), "show");
    renderHook(() => useDrawerDetails(store, ds, useRange(store)));
    act(() => store.getState().selectAt(1));
    expect(show).toHaveBeenLastCalledWith(list[1].oid, list[2].oid);
  });
});

describe("RangeDrawer copy (Codex msg-014 item 2)", () => {
  it("a refused range has no copy button", () => {
    const { ds, cr, list, view } = setup(3);
    ds.setState({
      key: { oid: list[0].oid, base: BASE, range: cr },
      details: null,
      error: { code: "range_invalid", message: "shallow" },
      loading: false,
    });
    view();
    expect(screen.queryByRole("button", { name: "Copy the git diff command" })).toBeNull();
  });

  it("a valid root-inclusive range copies the empty-tree command", async () => {
    const list = rows(2);
    const root = { ...list[1], parents: [] };
    const all = [list[0], root];
    const store = historyStore(all, 0, 1);
    const range = selectedRange(store.getState())!;
    const cr = commitRange(range.commits);
    const ds = detailsStore();
    ds.setState({
      key: { oid: all[0].oid, base: null, range: cr },
      details: details(all[0].oid, null),
      loading: false,
    });
    render(
      <RangeDrawer
        store={store}
        details={ds}
        width={320}
        range={range}
        commitRange={cr}
        base={null}
      />,
    );
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Copy the git diff command" }));
    });
    expect(writeText).toHaveBeenLastCalledWith(
      `git diff $(git hash-object -t tree /dev/null) ${all[0].oid}`,
    );
  });
});

describe("HistoryDrawer filter (Codex msg-014 item 3)", () => {
  function Harness({ store, ds }: { store: ReturnType<typeof historyStore>; ds: DetailsStore }) {
    const range = useRange(store);
    return (
      <HistoryDrawer
        store={store}
        details={ds}
        width={320}
        range={range}
        onOpen={() => undefined}
        onOpenRange={() => undefined}
      />
    );
  }

  it("keeps the filter single → range → single, and drops it when the drawer closes", () => {
    const list = rows(3);
    const store = historyStore(list, 0, 0);
    act(() => store.getState().selectAt(0));
    const ds = detailsStore();
    const fill = () => {
      const s = store.getState();
      const r = selectedRange(s);
      const oid = r ? r.newest.oid : s.selection!.commit.oid;
      const base = r ? BASE : s.selection!.commit.parents[0];
      ds.setState({
        key: r ? { oid, base, range: commitRange(r.commits) } : { oid, base },
        details: details(oid, base),
        loading: false,
      });
    };
    fill();
    const view = render(<Harness store={store} ds={ds} />);
    const field = () => screen.getByLabelText("Filter files") as HTMLInputElement;
    fireEvent.change(field(), { target: { value: "b.t" } });
    act(() => {
      store.getState().extendAt(2);
      fill();
    });
    expect(screen.getByText("Commit range")).toBeTruthy();
    expect(field().value).toBe("b.t");
    act(() => {
      store.getState().selectAt(0);
      fill();
    });
    expect(screen.getByText("Commit details")).toBeTruthy();
    expect(field().value).toBe("b.t");
    view.unmount();
    render(<Harness store={store} ds={ds} />);
    expect(field().value).toBe("");
  });
});
