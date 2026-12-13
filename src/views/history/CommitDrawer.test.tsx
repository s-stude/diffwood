// @vitest-environment happy-dom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { writeText } from "@tauri-apps/plugin-clipboard-manager";
import { createDetailsStore, type DetailsStore } from "../../app/details";
import { createHistoryStore, NOT_LOADED, type HistoryDeps } from "../../app/history";
import type { Commit, CommitDetails } from "../../services/types";
import CommitDrawer from "./CommitDrawer";
import { onHistoryKey } from "./useHistoryKeys";
import { useStore } from "zustand";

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
  Object.defineProperty(HTMLElement.prototype, "clientWidth", {
    configurable: true,
    get: () => 320,
  });
});

const never = () => new Promise<never>(() => undefined);
const P1 = "1".repeat(40);
const P2 = "2".repeat(40);
const commit = (parents: string[], extra: Partial<Commit> = {}): Commit => ({
  oid: "abcdef0123456789abcdef0123456789abcdef01",
  parents,
  author: "Ann Author",
  time: 1_700_000_000,
  subject: "Fix the parser",
  ...extra,
});
const details = (c: Commit, extra: Partial<CommitDetails> = {}): CommitDetails => ({
  oid: c.oid,
  parents: c.parents,
  author: { name: "Ann Author", email: "ann@example.com", time: c.time },
  committer: { name: "Ann Author", email: "ann@example.com", time: c.time },
  message: "Fix the parser\n\nThe body line.",
  base: c.parents[0] ?? null,
  files: [],
  totalFiles: 0,
  additions: 3,
  deletions: 1,
  notes: [],
  ...extra,
});

function setup(
  c: Commit,
  d: CommitDetails | null,
  onOpen?: (commit: Commit, fileKey?: string) => void,
) {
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
  // The selected commit is not in the (empty) loaded list, as after a refresh.
  store.setState({ selection: { commit: c, index: 4000 }, drawer: true });
  const selectOid = vi.fn(async () => undefined);
  store.setState({ selectOid });
  const detailsStore: DetailsStore = createDetailsStore("/r", {
    getCommitDetails: never,
    closeDetails: async () => undefined,
    nextIntent: async () => ({ epoch: 1, seq: 1 }),
  });
  if (d) detailsStore.setState({ key: { oid: c.oid, base: d.base }, details: d, loading: false });
  else detailsStore.setState({ key: { oid: c.oid, base: c.parents[0] ?? null }, loading: true });
  render(<CommitDrawer store={store} details={detailsStore} width={320} onOpen={onOpen} />);
  return { store, detailsStore, selectOid };
}

const file = (path: string) => ({
  status: "M" as const,
  path,
  oldKind: "file" as const,
  newKind: "file" as const,
  additions: 1,
  deletions: 0,
});

describe("CommitDrawer", () => {
  it("shows the list row's header at once, before the details arrive", () => {
    setup(commit([P1]), null);
    expect(screen.getByText("Fix the parser")).toBeTruthy();
    expect(screen.getByText("Ann Author")).toBeTruthy();
    expect(screen.getByText("abcdef0123456789abcd…")).toBeTruthy();
    expect(screen.queryByText("The body line.")).toBeNull();
  });

  it("shows Loading… only after 150 ms", async () => {
    vi.useFakeTimers();
    try {
      setup(commit([P1]), null);
      expect(screen.queryByText("Loading…")).toBeNull();
      await act(async () => {
        await vi.advanceTimersByTimeAsync(160);
      });
      expect(screen.getByText("Loading…")).toBeTruthy();
    } finally {
      vi.useRealTimers();
    }
  });

  it("shows the body, the email and the totals; no committer line when it is the author", () => {
    setup(commit([P1]), details(commit([P1])));
    expect(screen.getByText("The body line.")).toBeTruthy();
    expect(screen.getByText("<ann@example.com>")).toBeTruthy();
    expect(screen.getByText("+3")).toBeTruthy();
    expect(screen.getByText("−1")).toBeTruthy();
    expect(screen.getByText("Changed files (0)")).toBeTruthy();
    expect(screen.getByText("No changed files")).toBeTruthy();
    expect(screen.queryByText("Committer")).toBeNull();
  });

  it("shows the body after a CRLF separator (batch 2 review)", () => {
    const c = commit([P1]);
    setup(c, details(c, { message: "Fix the parser\r\n\r\nBody must stay visible.\r\n" }));
    expect(screen.getByText("Body must stay visible.")).toBeTruthy();
  });

  it("shows the committer when it differs from the author", () => {
    const c = commit([P1]);
    setup(c, details(c, { committer: { name: "Cid", email: "cid@x", time: c.time + 60 } }));
    expect(screen.getByText("Committer")).toBeTruthy();
    expect(screen.getByText("Cid")).toBeTruthy();
  });

  it("copy writes the full hash and shows Copied", async () => {
    setup(commit([P1]), null);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Copy full hash" }));
    });
    expect(writeText).toHaveBeenCalledWith(commit([P1]).oid);
    expect(screen.getByText("Copied")).toBeTruthy();
  });

  it("a parent link calls selectOid; the root shows none; a boundary says so", () => {
    const { selectOid } = setup(commit([P1, P2]), null);
    fireEvent.click(screen.getByRole("button", { name: P2.slice(0, 7) }));
    expect(selectOid).toHaveBeenCalledWith(P2);
    expect(screen.getByTestId("drawer-notices").textContent).toBe(
      `Compared with first parent ${P1.slice(0, 7)}. Select another parent in the commit tab.`,
    );
    cleanup();
    setup(commit([]), details(commit([])));
    expect(screen.getByText("none")).toBeTruthy();
    cleanup();
    const b = commit([], { boundary: true });
    setup(b, details(b, { boundary: true, additions: 0, deletions: 0 }));
    expect(screen.getByText("not available (shallow clone)")).toBeTruthy();
    expect(screen.getByText(/not in this shallow clone/)).toBeTruthy();
    expect(screen.queryByText("No changed files")).toBeNull();
  });

  it("shows the notes, the parent search failure, and no totals without line counts", () => {
    const c = commit([P1]);
    const { store } = setup(
      c,
      details(c, {
        notes: ["renames_skipped", "lines_unavailable"],
        additions: null,
        deletions: null,
      }),
    );
    expect(screen.getByText(/Rename detection was skipped/)).toBeTruthy();
    expect(screen.getByText(/Line counts are not shown/)).toBeTruthy();
    expect(screen.queryByText(/^\+/)).toBeNull();
    act(() => store.setState({ findFailed: NOT_LOADED }));
    expect(screen.getByText(NOT_LOADED)).toBeTruthy();
  });

  it("lists the files; a collapsed folder stays collapsed for the next commit", async () => {
    const c = commit([P1]);
    const file = (path: string) => ({
      status: "M" as const,
      path,
      oldKind: "file" as const,
      newKind: "file" as const,
      additions: 1,
      deletions: 0,
    });
    const { store, detailsStore } = setup(
      c,
      details(c, { files: [file("src/a.ts"), file("top.txt")], totalFiles: 2 }),
    );
    expect(await screen.findByText("a.ts")).toBeTruthy();
    fireEvent.click(screen.getByText("src"));
    expect(screen.queryByText("a.ts")).toBeNull();
    const next = commit([P1], { oid: "f".repeat(40), subject: "Next" });
    act(() => {
      store.setState({ selection: { commit: next, index: 1 } });
      detailsStore.setState({
        key: { oid: next.oid, base: P1 },
        details: details(next, { files: [file("src/b.ts"), file("z.txt")], totalFiles: 2 }),
      });
    });
    expect(await screen.findByText("z.txt")).toBeTruthy();
    expect(screen.getByText("src")).toBeTruthy();
    expect(screen.queryByText("b.ts")).toBeNull();
  });

  it("an error shows with Retry; ✕ closes the drawer", () => {
    const { store, detailsStore } = setup(commit([P1]), null);
    const retry = vi.fn();
    act(() => {
      detailsStore.setState({
        error: { code: "git_failed", message: "boom" },
        loading: false,
        retry,
      });
    });
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(retry).toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Close details" }));
    expect(store.getState().drawer).toBe(false);
  });

  it("a file double-click opens that file; Open in tab opens the commit", async () => {
    const onOpen = vi.fn();
    const file = (path: string) => ({
      status: "M" as const,
      path,
      additions: 1,
      deletions: 0,
    });
    const c = commit([P1]);
    setup(c, details(c, { files: [file("src/a.ts"), file("b.ts")], totalFiles: 2 }), onOpen);
    const a = (await screen.findByText("a.ts")).closest("[role=treeitem]")!;
    fireEvent.click(a);
    expect(a.getAttribute("aria-selected")).toBe("true");
    fireEvent.doubleClick(a);
    expect(onOpen).toHaveBeenLastCalledWith(c, "u:src/u:a.ts");
    fireEvent.click(screen.getByRole("button", { name: "Open in tab" }));
    expect(onOpen).toHaveBeenLastCalledWith(c);
  });

  it("has no Open in tab button without an open action", () => {
    setup(commit([P1]), null);
    expect(screen.queryByRole("button", { name: "Open in tab" })).toBeNull();
  });

  describe("files filter", () => {
    const c = commit([P1]);
    const next = commit([P1], { oid: "f".repeat(40), subject: "Next" });
    const withFiles = (x: Commit, paths: string[]) =>
      details(x, { files: paths.map(file), totalFiles: paths.length });
    const field = () => screen.getByLabelText("Filter files") as HTMLInputElement;

    it("shows only matching files; no match says so", async () => {
      setup(c, withFiles(c, ["src/a.ts", "src/b.ts", "top.txt"]));
      expect(await screen.findByText("top.txt")).toBeTruthy();
      fireEvent.change(field(), { target: { value: "a.ts" } });
      expect(screen.getByText("a.ts")).toBeTruthy();
      expect(screen.queryByText("b.ts")).toBeNull();
      expect(screen.queryByText("top.txt")).toBeNull();
      fireEvent.change(field(), { target: { value: "nothing" } });
      expect(screen.getByText("No matching files")).toBeTruthy();
    });

    it("keeps the text while stepping to another commit, also through a loading state", async () => {
      const { store, detailsStore } = setup(c, withFiles(c, ["src/a.ts", "top.txt"]));
      fireEvent.change(field(), { target: { value: "top" } });
      act(() => {
        store.setState({ selection: { commit: next, index: 1 } });
        detailsStore.setState({ key: { oid: next.oid, base: P1 }, details: null, loading: true });
      });
      expect(field().value).toBe("top");
      act(() => detailsStore.setState({ details: withFiles(next, ["top.md", "src/c.ts"]) }));
      expect(await screen.findByText("top.md")).toBeTruthy();
      expect(screen.queryByText("c.ts")).toBeNull();
      expect(field().value).toBe("top");
    });

    it("Esc leaves the field and the drawer stays open", () => {
      const { store } = setup(c, withFiles(c, ["top.txt"]));
      field().focus();
      expect(document.activeElement).toBe(field());
      const e = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
      Object.defineProperty(e, "target", { value: field() });
      onHistoryKey(e, store);
      expect(document.activeElement).not.toBe(field());
      expect(store.getState().drawer).toBe(true);
    });

    it("is cleared when the drawer closes (the history view unmounts it)", async () => {
      const { store, detailsStore } = setup(c, withFiles(c, ["top.txt"]));
      cleanup();
      // As HistoryView: the drawer is shown only while it is open.
      function Shown() {
        const open = useStore(store, (s) => s.drawer);
        return open ? <CommitDrawer store={store} details={detailsStore} width={320} /> : null;
      }
      render(<Shown />);
      fireEvent.change(field(), { target: { value: "top" } });
      act(() => store.getState().closeDrawer());
      expect(screen.queryByLabelText("Filter files")).toBeNull();
      act(() => store.setState({ drawer: true }));
      expect(field().value).toBe("");
    });

    it("has no field for a commit without changed files", () => {
      setup(c, details(c));
      expect(screen.queryByLabelText("Filter files")).toBeNull();
    });
  });
});

describe("CommitDrawer shows only its own request (Codex msg-014 item 1)", () => {
  it("a range result for the same newest commit is not shown", async () => {
    const { commitRange } = await import("../../services/range");
    const c = commit([P1]);
    const { detailsStore } = setup(c, null);
    const older = commit([P2], { oid: "9".repeat(40) });
    act(() =>
      detailsStore.setState({
        key: { oid: c.oid, base: P2, range: commitRange([c, older]) },
        details: details(c, { base: P2, additions: 41, files: [file("r.txt")], totalFiles: 1 }),
        loading: false,
      }),
    );
    expect(screen.queryByText("+41")).toBeNull();
    expect(screen.queryByText("r.txt")).toBeNull();
  });

  it("a stale range error is not shown", async () => {
    const { commitRange } = await import("../../services/range");
    const c = commit([P1]);
    const { detailsStore } = setup(c, null);
    act(() =>
      detailsStore.setState({
        key: {
          oid: c.oid,
          base: P2,
          range: commitRange([c, commit([P2], { oid: "9".repeat(40) })]),
        },
        error: { code: "range_invalid", message: "not one line" },
        loading: false,
      }),
    );
    expect(screen.queryByText("not one line")).toBeNull();
    expect(screen.queryByRole("button", { name: "Retry" })).toBeNull();
  });
});
