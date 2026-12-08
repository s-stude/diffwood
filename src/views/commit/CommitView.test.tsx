// @vitest-environment happy-dom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { createDetailsStore, type DetailsDeps } from "../../app/details";
import { createTabsStore } from "../../app/tabs";
import type { ChangedFile, Commit, CommitDetails, SessionId } from "../../services/types";
import CommitView from "./CommitView";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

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
const file = (path: string): ChangedFile => ({
  status: "M",
  path,
  oldKind: "file",
  newKind: "file",
  additions: 1,
  deletions: 1,
});
const details = (c: Commit, extra: Partial<CommitDetails> = {}): CommitDetails => ({
  oid: c.oid,
  parents: c.parents,
  author: { name: "Ann Author", email: "a@x", time: c.time },
  committer: { name: "Ann Author", email: "a@x", time: c.time },
  message: c.subject,
  base: c.parents[0] ?? null,
  files: [file("z.txt"), file("src/b.ts"), file("src/a.ts")],
  totalFiles: 3,
  additions: 3,
  deletions: 3,
  notes: [],
  ...extra,
});

function setup(c: Commit, d: (c: Commit) => CommitDetails = details) {
  const reads: [string, string | null][] = [];
  const closes: SessionId[] = [];
  let seq = 0;
  const deps: DetailsDeps = {
    getCommitDetails: async (_i, _root, oid, base) => {
      reads.push([oid, base]);
      return d(c);
    },
    closeDetails: async (i) => {
      closes.push(i);
    },
    nextIntent: async () => ({ epoch: 1, seq: ++seq }),
    delayMs: 0,
  };
  const tabs = createTabsStore();
  const store = createDetailsStore("/r", deps);
  render(<CommitView tabs={tabs} details={store} />);
  return { tabs, store, reads, closes };
}

const settle = () => act(() => new Promise((r) => setTimeout(r, 10)));

describe("CommitView", () => {
  it("reads the details with the first parent as base and selects the first file in tree order", async () => {
    const c = commit([P1, P2]);
    const { tabs, reads } = setup(c);
    act(() => tabs.getState().open(c));
    await settle();
    expect(reads).toEqual([[c.oid, P1]]);
    expect(tabs.getState().commit?.fileKey).toBe("u:src/u:a.ts");
    expect(screen.getByTestId("diff-file").textContent).toBe("src/a.ts");
    expect(screen.getByText("Changed files (3)")).toBeTruthy();
    expect(screen.getByText(`Compared with first parent ${P1.slice(0, 7)}`)).toBeTruthy();
  });

  it("a tab opened with a file keeps that file", async () => {
    const c = commit([P1]);
    const { tabs } = setup(c);
    act(() => tabs.getState().open(c, "u:z.txt"));
    await settle();
    expect(tabs.getState().commit?.fileKey).toBe("u:z.txt");
    expect(screen.getByTestId("diff-file").textContent).toBe("z.txt");
  });

  it("a root commit reads with base null", async () => {
    const c = commit([]);
    const { tabs, reads } = setup(c);
    act(() => tabs.getState().open(c));
    await settle();
    expect(reads).toEqual([[c.oid, null]]);
  });

  it("a click selects a file; the filter keeps matching rows", async () => {
    const c = commit([P1]);
    const { tabs } = setup(c);
    act(() => tabs.getState().open(c));
    await settle();
    fireEvent.click(screen.getByText("z.txt"));
    expect(tabs.getState().commit?.fileKey).toBe("u:z.txt");
    fireEvent.change(screen.getByLabelText("Filter files"), { target: { value: "A.T" } });
    expect(tabs.getState().commit?.filter).toBe("A.T");
    const tree = within(screen.getByRole("tree"));
    expect(tree.queryByText("z.txt")).toBeNull();
    expect(tree.getByText("a.ts")).toBeTruthy();
    expect(screen.getByTestId("diff-file").textContent).toBe("z.txt");
  });

  it("shows the boundary and the empty commit texts", async () => {
    const c = commit([], { boundary: true });
    const a = setup(c, (x) => details(x, { boundary: true, files: [], totalFiles: 0 }));
    act(() => a.tabs.getState().open(c));
    await settle();
    expect(screen.getByText(/not in this shallow clone/)).toBeTruthy();
    cleanup();
    const e = setup(commit([P1]), (x) => details(x, { files: [], totalFiles: 0 }));
    act(() => e.tabs.getState().open(commit([P1])));
    await settle();
    expect(screen.getByText("No changed files")).toBeTruthy();
  });

  it("closing the tab clears its details store with one close", async () => {
    const c = commit([P1]);
    const { tabs, store, closes } = setup(c);
    await settle();
    expect(closes).toHaveLength(0);
    act(() => tabs.getState().open(c));
    await settle();
    act(() => tabs.getState().close());
    await settle();
    expect(store.getState().key).toBeNull();
    expect(closes).toHaveLength(1);
  });

  it("shows the file list notes of the details", async () => {
    const c = commit([P1]);
    const { tabs } = setup(c, (x) =>
      details(x, { notes: ["renames_skipped", "lines_unavailable"] }),
    );
    act(() => tabs.getState().open(c));
    await settle();
    expect(screen.getByText(/Rename detection was skipped/)).toBeTruthy();
    expect(screen.getByText(/Line counts are not shown/)).toBeTruthy();
  });
});
