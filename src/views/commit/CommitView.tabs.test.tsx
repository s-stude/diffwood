// @vitest-environment happy-dom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createDetailsStore, type DetailsDeps } from "../../app/details";
import { createFileDiffStore, type FileDiffDeps } from "../../app/fileDiff";
import { createTabsStore, type TabRange, type TabsStore } from "../../app/tabs";
import { commitRange } from "../../services/range";
import { fakeMonaco, type FakeView } from "../../test/fakeMonaco";
import type { ChangedFile, Commit, CommitDetails, FileDiff, SessionId } from "../../services/types";
import CommitView from "./CommitView";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

const monaco = vi.hoisted(() => ({
  fake: null as unknown as ReturnType<typeof import("../../test/fakeMonaco").fakeMonaco>,
  loads: 0,
  hold: false,
  pending: [] as (() => void)[],
}));

vi.mock("../../diff/monaco", async (importOriginal) => {
  const real = await importOriginal<typeof import("../../diff/monaco")>();
  return {
    languageFor: real.languageFor,
    loadMonaco: () => {
      monaco.loads++;
      if (!monaco.hold) return Promise.resolve(monaco.fake.loaded);
      return new Promise((resolve) => monaco.pending.push(() => resolve(monaco.fake.loaded)));
    },
  };
});

// Animation frames run only when a test asks, so a restore can be caught between its two steps.
let frames: { cb: FrameRequestCallback; cancelled: boolean }[] = [];
const runFrames = () =>
  act(() => {
    const now = frames;
    frames = [];
    for (const f of now) if (!f.cancelled) f.cb(0);
  });

beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, "clientHeight", {
    configurable: true,
    get: () => 480,
  });
});

beforeEach(() => {
  monaco.fake = fakeMonaco();
  monaco.loads = 0;
  monaco.hold = false;
  monaco.pending = [];
  frames = [];
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
    frames.push({ cb, cancelled: false });
    return frames.length;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => {
    if (frames[id - 1]) frames[id - 1].cancelled = true;
  });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const P1 = "1".repeat(40);
const P2 = "2".repeat(40);
const mk = (n: string, parents = [P1]): Commit => ({
  oid: n.repeat(40),
  parents,
  author: "Ann",
  time: 1_700_000_000,
  subject: `subject ${n}`,
});
const A = mk("a");
const B = mk("b");
const C = mk("c");

const file = (path: string): ChangedFile => ({
  status: "M",
  path,
  oldKind: "file",
  newKind: "file",
  additions: 1,
  deletions: 1,
});
const detailsOf = (
  oid: string,
  base: string | null,
  files = ["f.txt", "g.txt"],
): CommitDetails => ({
  oid,
  parents: [P1],
  author: { name: "Ann", email: "a@x", time: 1 },
  committer: { name: "Ann", email: "a@x", time: 1 },
  message: "m",
  base,
  files: files.map(file),
  totalFiles: files.length,
  additions: 1,
  deletions: 1,
  notes: [],
});

type Deferred<T> = { resolve: (v: T) => void; reject: (e: unknown) => void };

// Slow fakes: a read waits until the test answers it, unless `auto` is on.
function setup(
  opts: { auto?: boolean; files?: (oid: string, base: string | null) => string[] } = {},
) {
  const auto = opts.auto ?? true;
  const reads: ({ oid: string; base: string | null; range?: unknown } & Deferred<CommitDetails>)[] =
    [];
  const closes: SessionId[] = [];
  const diffReads: ({
    oid: string;
    base: string | null;
    path: string;
    range?: boolean;
  } & Deferred<FileDiff>)[] = [];
  const diffCloses: SessionId[] = [];
  let seq = 0;
  const files = opts.files ?? (() => ["f.txt", "g.txt"]);
  const deps: DetailsDeps = {
    getCommitDetails: (_i, _r, oid, base, range) =>
      new Promise((resolve, reject) => {
        reads.push({ oid, base, range, resolve, reject });
        if (auto) resolve(detailsOf(oid, base, files(oid, base)));
      }),
    closeDetails: async (i) => {
      closes.push(i);
    },
    nextIntent: async () => ({ epoch: 1, seq: ++seq }),
    delayMs: 0,
  };
  const diffDeps: FileDiffDeps = {
    getFileDiff: (_i, _r, oid, base, path, _old, range) =>
      new Promise((resolve, reject) => {
        diffReads.push({ oid, base, path: path.text, range, resolve, reject });
        const text = `${oid.slice(0, 1)}:${path.text}`;
        if (auto) resolve({ state: "text", old: side(text), new: side(`${text}!`) });
      }),
    closeFileDiff: async (i) => {
      diffCloses.push(i);
    },
    nextIntent: async () => ({ epoch: 2, seq: ++seq }),
    delayMs: 0,
  };
  const tabs = createTabsStore({ diffMode: "split" });
  const details = createDetailsStore("/r", deps, { cache: {} });
  const fileDiff = createFileDiffStore("/r", diffDeps);
  const view = render(<CommitView tabs={tabs} details={details} fileDiff={fileDiff} />);
  return { tabs, details, fileDiff, reads, closes, diffReads, diffCloses, view };
}

const side = (text: string) => ({ oid: "o".repeat(40), kind: "file" as const, size: 1, text });

const editor = () => monaco.fake.editors[monaco.fake.editors.length - 1];
const shownText = () => editor()?.model?.original.text ?? null;
const settle = () => act(() => new Promise((r) => setTimeout(r, 10)));

async function showing(text: string) {
  await waitFor(() => expect(shownText()).toBe(text));
}

// Monaco answers the diff of the shown pair.
const diffDone = () => act(() => editor().fire());

describe("CommitView: change navigation state (batch 2 review)", () => {
  it("returning to a file without a saved view starts with no current change", async () => {
    const { tabs } = setup();
    open(tabs, A);
    await showing("a:f.txt");
    editor().changes = [1, 5].map((n) => ({
      originalStartLineNumber: n,
      originalEndLineNumber: n,
      modifiedStartLineNumber: n,
      modifiedEndLineNumber: n,
    }));
    diffDone();
    fireEvent.click(screen.getByRole("button", { name: "Next change" }));
    fireEvent.click(screen.getByRole("button", { name: "Next change" }));
    expect(screen.getByTestId("change-counter").textContent).toBe("2 / 2");
    act(() => tabs.getState().selectFile("u:g.txt"));
    await showing("a:g.txt");
    diffDone();
    act(() => tabs.getState().selectFile("u:f.txt"));
    await showing("a:f.txt");
    diffDone();
    runFrames();
    expect(tabs.getState().tabs.get(A.oid)?.view).toBeNull();
    expect(screen.getByTestId("change-counter").textContent).toBe("– / 2");
  });

  it("unmount releases the global step callback", async () => {
    const { devDiff } = await import("../../diff/devDiff");
    const { tabs, view } = setup();
    open(tabs, A);
    await showing("a:f.txt");
    diffDone();
    expect(devDiff.step).toBeTypeOf("function");
    view.unmount();
    expect(devDiff.step).toBeNull();
  });
});

function open(tabs: TabsStore, c: Commit, fileKey?: string) {
  act(() => tabs.getState().open(c, fileKey ? { fileKey } : undefined));
}

describe("CommitView with several tabs: reader target", () => {
  it("A → B → A: B's pending read is closed; A shows from the cache; a late B result is dropped", async () => {
    const { tabs, details, reads, closes } = setup({ auto: false });
    open(tabs, A);
    await waitFor(() => expect(reads).toHaveLength(1));
    act(() => reads[0].resolve(detailsOf(A.oid, P1)));
    await settle();
    open(tabs, B);
    await waitFor(() => expect(reads).toHaveLength(2));
    const before = closes.length;
    act(() => tabs.getState().activate(A.oid));
    await settle();
    expect(closes.length).toBe(before + 1);
    expect(reads).toHaveLength(2);
    expect(details.getState().details?.oid).toBe(A.oid);
    act(() => reads[1].resolve(detailsOf(B.oid, P1)));
    await settle();
    expect(details.getState().details?.oid).toBe(A.oid);
    expect(screen.getByText("subject a")).toBeTruthy();
  });

  it("A loading → History → A: one read; History → B closes A's read and reads B", async () => {
    const { tabs, reads, closes } = setup({ auto: false });
    open(tabs, A);
    await waitFor(() => expect(reads).toHaveLength(1));
    act(() => tabs.getState().activate("history"));
    act(() => tabs.getState().activate(A.oid));
    await settle();
    expect(reads).toHaveLength(1);
    act(() => tabs.getState().activate("history"));
    open(tabs, B);
    await waitFor(() => expect(reads).toHaveLength(2));
    expect(reads[1].oid).toBe(B.oid);
    expect(closes).toHaveLength(1);
  });

  it("a details result while History is active starts the retained tab's own file read", async () => {
    const { tabs, reads, diffReads } = setup({ auto: false });
    open(tabs, A);
    await waitFor(() => expect(reads).toHaveLength(1));
    act(() => tabs.getState().activate("history"));
    act(() => reads[0].resolve(detailsOf(A.oid, P1)));
    await waitFor(() => expect(diffReads).toHaveLength(1));
    expect(diffReads[0]).toMatchObject({ oid: A.oid, path: "f.txt" });
    expect(tabs.getState().tabs.get(A.oid)?.fileKey).toBe("u:f.txt");
  });

  it("a tab that is neither active nor retained never reads", async () => {
    const { tabs, reads, diffReads } = setup();
    open(tabs, A);
    open(tabs, B);
    open(tabs, C);
    await showing("c:f.txt");
    act(() => tabs.getState().activate(A.oid));
    await showing("a:f.txt");
    act(() => tabs.getState().activate("history"));
    await settle();
    // B was opened and left before its read started, so it was never a reader target long enough.
    expect(new Set(reads.map((r) => r.oid))).toEqual(new Set([A.oid, C.oid]));
    const before = [reads.length, diffReads.length];
    act(() => tabs.getState().close(C.oid));
    act(() => tabs.getState().close(B.oid));
    await settle();
    expect([reads.length, diffReads.length]).toEqual(before);
  });

  it("✕ on the retained A while History is active and B open: one close each, no B read, pair released", async () => {
    const { tabs, reads, diffReads, closes, diffCloses } = setup();
    open(tabs, B);
    await showing("b:f.txt");
    open(tabs, A);
    await showing("a:f.txt");
    act(() => tabs.getState().activate("history"));
    const r = [reads.length, diffReads.length, closes.length, diffCloses.length];
    const same = editor();
    act(() => tabs.getState().close(A.oid));
    await settle();
    expect([reads.length, diffReads.length]).toEqual([r[0], r[1]]);
    expect(closes.length).toBe(r[2] + 1);
    expect(diffCloses.length).toBe(r[3] + 1);
    expect(editor()).toBe(same);
    expect(same.disposed).toBe(false);
    expect(same.model).toBeNull();
    expect(monaco.fake.live()).toHaveLength(0);
  });

  it("details with the right OID and another base are not used", async () => {
    const { tabs, reads, diffReads } = setup({ auto: false });
    open(tabs, A);
    await waitFor(() => expect(reads).toHaveLength(1));
    act(() => reads[0].resolve(detailsOf(A.oid, P2)));
    await settle();
    expect(screen.queryByText("f.txt")).toBeNull();
    expect(screen.queryByText(/Changed files \(/)).toBeNull();
    expect(tabs.getState().tabs.get(A.oid)?.fileKey).toBeNull();
    expect(diffReads).toHaveLength(0);
  });

  it("History → the same tab: no new read and no new pair", async () => {
    const { tabs, reads, diffReads } = setup();
    open(tabs, A);
    await showing("a:f.txt");
    const models = monaco.fake.models.length;
    act(() => tabs.getState().activate("history"));
    act(() => tabs.getState().activate(A.oid));
    await settle();
    expect([reads.length, diffReads.length]).toEqual([1, 1]);
    expect(monaco.fake.models.length).toBe(models);
  });
});

describe("CommitView with several tabs: shared editor and saved view", () => {
  it("a tab switch saves the outgoing pair into its owner; the return restores after the diff, then both sides in the next frame", async () => {
    const { tabs } = setup();
    open(tabs, A);
    await showing("a:f.txt");
    diffDone();
    const e = editor();
    open(tabs, B);
    await showing("b:f.txt");
    expect(e.calls[0]).toBe("save 1 of a:f.txt");
    const saved = tabs.getState().tabs.get(A.oid)?.view;
    expect(saved?.key).toBe(`${A.oid}\u0000${P1}\u0000u:f.txt`);
    expect((saved?.state as FakeView).text).toBe("a:f.txt");
    expect(tabs.getState().tabs.get(B.oid)?.view).toBeNull();
    diffDone();
    act(() => tabs.getState().activate(A.oid));
    await showing("a:f.txt");
    expect(e.calls.filter((c) => c.startsWith("restore"))).toEqual([]);
    diffDone();
    expect(e.calls.filter((c) => c.startsWith("restore"))).toEqual(["restore 1 into a:f.txt"]);
    runFrames();
    expect(e.calls.filter((c) => c.startsWith("restore"))).toEqual([
      "restore 1 into a:f.txt",
      "restore original o1 into a:f.txt",
      "restore modified m1 into a:f.txt",
    ]);
    diffDone();
    runFrames();
    expect(e.calls.filter((c) => c.startsWith("restore"))).toHaveLength(3);
  });

  it("the frame after the restore sets the saved horizontal scroll again (Task 9)", async () => {
    const { tabs } = setup();
    open(tabs, A);
    await showing("a:f.txt");
    diffDone();
    const e = editor();
    const side = (left: number) => ({ viewState: { scrollLeft: left } });
    e.saveViewState = () =>
      ({ n: 9, text: "a:f.txt", original: side(0), modified: side(500) }) as never;
    open(tabs, B);
    await showing("b:f.txt");
    diffDone();
    act(() => tabs.getState().activate(A.oid));
    await showing("a:f.txt");
    diffDone();
    runFrames();
    expect(e.calls.filter((c) => c.startsWith("scroll"))).toEqual([]);
    runFrames();
    expect(e.calls.filter((c) => c.startsWith("scroll"))).toEqual(["scroll modified 500"]);
    open(tabs, B);
    await showing("b:f.txt");
    act(() => tabs.getState().activate(A.oid));
    await showing("a:f.txt");
    diffDone();
    runFrames();
    act(() => tabs.getState().activate(B.oid));
    runFrames();
    expect(e.calls.filter((c) => c.startsWith("scroll"))).toEqual(["scroll modified 500"]);
  });

  it("History activation saves the view; a late diff event of an older pair does not restore", async () => {
    const { tabs } = setup();
    open(tabs, A);
    await showing("a:f.txt");
    diffDone();
    const e = editor();
    const oldListeners = [...e.listeners];
    act(() => tabs.getState().activate("history"));
    expect(e.calls).toEqual(["save 1 of a:f.txt"]);
    open(tabs, B);
    await showing("b:f.txt");
    act(() => {
      for (const cb of oldListeners) cb();
    });
    runFrames();
    expect(e.calls.filter((c) => c.startsWith("restore"))).toEqual([]);
  });

  it("A → B during A's queued restore frame: nothing is restored into B, A's view is not overwritten", async () => {
    const { tabs } = setup();
    open(tabs, A);
    await showing("a:f.txt");
    diffDone();
    const e = editor();
    open(tabs, B);
    await showing("b:f.txt");
    diffDone();
    act(() => tabs.getState().activate(A.oid));
    await showing("a:f.txt");
    diffDone();
    const view = tabs.getState().tabs.get(A.oid)?.view;
    act(() => tabs.getState().activate(B.oid));
    await showing("b:f.txt");
    runFrames();
    expect(e.calls.filter((c) => c.includes("into b:"))).toEqual([]);
    expect(tabs.getState().tabs.get(A.oid)?.view).toBe(view);
  });

  it("A → B → A before A's first restore completes: A's last valid snapshot is restored once", async () => {
    const { tabs } = setup();
    open(tabs, A);
    await showing("a:f.txt");
    diffDone();
    const e = editor();
    open(tabs, B);
    await showing("b:f.txt");
    act(() => tabs.getState().activate(A.oid));
    await showing("a:f.txt");
    act(() => tabs.getState().activate(B.oid));
    await showing("b:f.txt");
    act(() => tabs.getState().activate(A.oid));
    await showing("a:f.txt");
    diffDone();
    runFrames();
    expect(e.calls.filter((c) => c.startsWith("save") && c.includes("a:"))).toEqual([
      "save 1 of a:f.txt",
    ]);
    expect(e.calls.filter((c) => c.startsWith("restore"))).toEqual([
      "restore 1 into a:f.txt",
      "restore original o1 into a:f.txt",
      "restore modified m1 into a:f.txt",
    ]);
  });

  it("a file change drops the tab's saved view: the old file comes back at the top", async () => {
    const { tabs } = setup();
    open(tabs, A);
    await showing("a:f.txt");
    diffDone();
    const e = editor();
    act(() => tabs.getState().activate("history"));
    expect(tabs.getState().tabs.get(A.oid)?.view).not.toBeNull();
    act(() => tabs.getState().activate(A.oid));
    act(() => tabs.getState().selectFile("u:g.txt"));
    expect(tabs.getState().tabs.get(A.oid)?.view).toBeNull();
    await showing("a:g.txt");
    expect(tabs.getState().tabs.get(A.oid)?.view).toBeNull();
    act(() => tabs.getState().selectFile("u:f.txt"));
    await showing("a:f.txt");
    diffDone();
    runFrames();
    expect(e.calls.filter((c) => c.startsWith("restore"))).toEqual([]);
  });

  it("the change index is saved with the view and comes back after the restore", async () => {
    const { tabs } = setup();
    open(tabs, A);
    await showing("a:f.txt");
    const e = editor();
    e.changes = [
      {
        originalStartLineNumber: 1,
        originalEndLineNumber: 1,
        modifiedStartLineNumber: 1,
        modifiedEndLineNumber: 1,
      },
      {
        originalStartLineNumber: 5,
        originalEndLineNumber: 5,
        modifiedStartLineNumber: 5,
        modifiedEndLineNumber: 5,
      },
    ];
    diffDone();
    fireEvent.click(screen.getByRole("button", { name: /Next change/ }));
    fireEvent.click(screen.getByRole("button", { name: /Next change/ }));
    expect(screen.getByTestId("change-counter").textContent).toContain("2 / 2");
    open(tabs, B);
    await showing("b:f.txt");
    expect(tabs.getState().tabs.get(A.oid)?.view?.change).toBe(1);
    act(() => tabs.getState().activate(A.oid));
    await showing("a:f.txt");
    diffDone();
    runFrames();
    runFrames();
    expect(screen.getByTestId("change-counter").textContent).toContain("2 / 2");
  });
});

describe("CommitView with several tabs: the viewer's life", () => {
  it("the viewer stays mounted through no file, an empty comparison, History and closing a retained tab", async () => {
    const { tabs, reads, diffReads } = setup({ auto: false });
    open(tabs, A);
    await waitFor(() => expect(monaco.fake.editors).toHaveLength(1));
    const e = editor();
    await waitFor(() => expect(reads).toHaveLength(1));
    act(() => reads[0].resolve(detailsOf(A.oid, P1, [])));
    await settle();
    expect(screen.getByText("No changed files")).toBeTruthy();
    open(tabs, B);
    await waitFor(() => expect(reads).toHaveLength(2));
    act(() => reads[1].resolve(detailsOf(B.oid, P1, ["x.txt"])));
    await waitFor(() => expect(diffReads).toHaveLength(1));
    act(() => diffReads[0].resolve({ state: "text", old: side("b:x"), new: side("b:y") }));
    await showing("b:x");
    act(() => tabs.getState().activate(A.oid));
    await settle();
    expect(e.model).toBeNull();
    act(() => tabs.getState().activate("history"));
    act(() => tabs.getState().close(A.oid));
    await settle();
    expect(monaco.fake.editors).toEqual([e]);
    expect(e.disposed).toBe(false);
    expect(e.model).toBeNull();
  });

  it("a History-only open loads no Monaco and makes no editor", async () => {
    setup();
    await settle();
    expect(monaco.loads).toBe(0);
    expect(monaco.fake.editors).toHaveLength(0);
    expect(screen.queryByTestId("diff-editor")).toBeNull();
  });

  it("closing the last commit tab disposes the editor, the view model and the models", async () => {
    const { tabs } = setup();
    open(tabs, A);
    open(tabs, B);
    await showing("b:f.txt");
    const e = editor();
    act(() => tabs.getState().close(B.oid));
    await showing("a:f.txt");
    act(() => tabs.getState().close(A.oid));
    await settle();
    expect(e.disposed).toBe(true);
    expect(e.viewModels.every((vm) => vm.disposed)).toBe(true);
    expect(monaco.fake.live()).toHaveLength(0);
  });

  it("closing the last tab while Monaco loads creates no editor after the load", async () => {
    monaco.hold = true;
    const { tabs } = setup();
    open(tabs, A);
    await waitFor(() => expect(monaco.pending).toHaveLength(1));
    act(() => tabs.getState().close(A.oid));
    await act(async () => {
      for (const p of monaco.pending) p();
      await Promise.resolve();
    });
    await settle();
    expect(monaco.fake.editors).toHaveLength(0);
  });
});

describe("merge parent selector (Task 3)", () => {
  const M = mk("m", [P1, P2]);
  const byBase = (_oid: string, base: string | null) =>
    base === P2 ? ["f.txt", "only2.txt"] : ["f.txt", "only1.txt"];
  const select = () => screen.getByRole("combobox", { name: "Compare with" }) as HTMLSelectElement;
  const choose = (i: number) => fireEvent.change(select(), { target: { value: String(i) } });

  it("lists the parents; parent 2 reads details and the file diff with base parents[1]", async () => {
    const { tabs, reads, diffReads } = setup({ files: byBase });
    open(tabs, M);
    await showing("m:f.txt");
    expect([...select().options].map((o) => o.textContent)).toEqual([
      "Parent 1 · 1111111",
      "Parent 2 · 2222222",
    ]);
    expect(screen.getByText("Compared with first parent 1111111")).toBeTruthy();
    choose(1);
    await waitFor(() => expect(reads.at(-1)).toMatchObject({ oid: M.oid, base: P2 }));
    await waitFor(() => expect(diffReads.at(-1)).toMatchObject({ base: P2, path: "f.txt" }));
    expect(tabs.getState().tabs.get(M.oid)).toMatchObject({ parent: 1, fileKey: "u:f.txt" });
    expect(screen.getByText("Compared with parent 2 2222222")).toBeTruthy();
  });

  it("a file only in parent 1's comparison → the first file of the new tree", async () => {
    const { tabs, diffReads } = setup({ files: byBase });
    open(tabs, M, "u:only1.txt");
    await showing("m:only1.txt");
    choose(1);
    await waitFor(() => expect(tabs.getState().tabs.get(M.oid)?.fileKey).toBe("u:f.txt"));
    await waitFor(() => expect(diffReads.at(-1)).toMatchObject({ base: P2, path: "f.txt" }));
  });

  it("details of parent 1 that arrive after the switch to parent 2 are dropped", async () => {
    const { tabs, reads, details } = setup({ auto: false });
    open(tabs, M);
    await waitFor(() => expect(reads).toHaveLength(1));
    choose(1);
    await waitFor(() => expect(reads).toHaveLength(2));
    act(() => reads[0].resolve(detailsOf(M.oid, P1, ["one.txt"])));
    await settle();
    expect(details.getState().details).toBeNull();
    expect(screen.queryByText("one.txt")).toBeNull();
    act(() => reads[1].resolve(detailsOf(M.oid, P2, ["two.txt"])));
    expect((await screen.findAllByText("two.txt")).length).toBeGreaterThan(0);
  });

  it("an open with parent 1 and a file (drawer) on a tab that shows parent 2 → parent 1 and that file", async () => {
    const { tabs, diffReads } = setup({ files: byBase });
    open(tabs, M);
    await showing("m:f.txt");
    choose(1);
    await waitFor(() => expect(diffReads.at(-1)?.base).toBe(P2));
    act(() => tabs.getState().activate("history"));
    act(() => tabs.getState().open(M, { fileKey: "u:only1.txt", parent: 0 }));
    await showing("m:only1.txt");
    expect(diffReads.at(-1)).toMatchObject({ base: P1, path: "only1.txt" });
    expect(select().value).toBe("0");
  });

  it("no commit bar for a normal or a root commit", async () => {
    const { tabs } = setup();
    open(tabs, A);
    await showing("a:f.txt");
    expect(screen.queryByTestId("commit-bar")).toBeNull();
    open(tabs, mk("r", []));
    await settle();
    expect(screen.queryByTestId("commit-bar")).toBeNull();
  });

  it("empty against parent 1, files against parent 2: empty → non-empty → empty, the select stays", async () => {
    const { tabs } = setup({ files: (_o, base) => (base === P2 ? ["x.txt"] : []) });
    open(tabs, M);
    expect(await screen.findByText("No changed files")).toBeTruthy();
    expect(select()).toBeTruthy();
    choose(1);
    await showing("m:x.txt");
    choose(0);
    expect(await screen.findByText("No changed files")).toBeTruthy();
    expect(select().value).toBe("0");
    expect(tabs.getState().tabs.get(M.oid)?.fileKey).toBeNull();
  });

  it("the select stays usable while details load, after an error, and for a shallow boundary", async () => {
    const { tabs, reads } = setup({ auto: false });
    open(tabs, M);
    await waitFor(() => expect(reads).toHaveLength(1));
    expect(select().disabled).toBe(false);
    choose(1);
    await waitFor(() => expect(reads).toHaveLength(2));
    act(() => reads[1].reject({ code: "git_failed", message: "boom" }));
    expect(await screen.findByText("boom")).toBeTruthy();
    choose(0);
    await waitFor(() => expect(reads).toHaveLength(3));
    act(() => reads[2].resolve({ ...detailsOf(M.oid, P1, []), boundary: true }));
    expect(await screen.findByText(/not in this shallow clone/)).toBeTruthy();
    choose(1);
    await waitFor(() => expect(reads.at(-1)?.base).toBe(P2));
  });

  it("each tab keeps its own parent through tab switches", async () => {
    const N = mk("n", [P1, P2]);
    const { tabs } = setup({ files: byBase });
    open(tabs, M);
    await showing("m:f.txt");
    choose(1);
    open(tabs, N);
    await showing("n:f.txt");
    expect(select().value).toBe("0");
    act(() => tabs.getState().activate(M.oid));
    await waitFor(() => expect(select().value).toBe("1"));
    act(() => tabs.getState().activate(N.oid));
    await waitFor(() => expect(select().value).toBe("0"));
    expect(tabs.getState().tabs.get(M.oid)?.parent).toBe(1);
  });
});

describe("sidebar message (Task 5)", () => {
  it("shows the subject wrapped and the body when the details are there; the body scrolls in its block", async () => {
    const long = "A long subject ".repeat(12).trim();
    const body = Array.from({ length: 80 }, (_, i) => `body line ${i}`).join("\n");
    const { tabs, reads } = setup({ auto: false });
    open(tabs, mk("s"));
    tabs.setState((s) => {
      const t = s.tabs.get("s".repeat(40))!;
      const next = new Map(s.tabs);
      next.set(t.commit.oid, { ...t, commit: { ...t.commit, subject: long } });
      return { tabs: next };
    });
    await waitFor(() => expect(reads).toHaveLength(1));
    const block = screen.getByTestId("tab-message");
    expect(block.textContent).toBe(long);
    expect(block.className).toContain("max-h-[30vh]");
    expect(block.className).toContain("overflow-y-auto");
    expect(block.querySelector(".truncate")).toBeNull();
    act(() =>
      reads[0].resolve({ ...detailsOf("s".repeat(40), P1), message: `${long}\n\n${body}\n` }),
    );
    await waitFor(() => expect(block.textContent).toBe(long + body));
    expect(block.querySelector("p")?.className).toContain("whitespace-pre-wrap");
    expect(screen.getByRole("tree").closest(".flex-1")).toBeTruthy();
  });
});

describe("CommitView: range tab (docs/plans/completed/multi-commit-diff.md, Task 3)", () => {
  const M = mk("m", [P1, P2]);
  const O = mk("o", [P2]);
  const range = (rows: Commit[]): TabRange => ({
    ...commitRange(rows),
    oldestCommit: rows[rows.length - 1],
  });

  it("reads details with the range and file diffs with the range flag; header says Base; no commit bar", async () => {
    const { tabs, reads, diffReads } = setup();
    const r = range([M, O]);
    act(() => tabs.getState().open(M, { range: r }));
    await showing("m:f.txt");
    expect(reads[0]).toMatchObject({
      oid: M.oid,
      base: P2,
      range: { oldest: O.oid, commits: [M.oid, O.oid] },
    });
    expect(diffReads[0]).toMatchObject({ oid: M.oid, base: P2, path: "f.txt", range: true });
    expect(screen.getByText(/^Base/)).toBeTruthy();
    expect(screen.queryByTestId("commit-bar")).toBeNull();
    expect(screen.getByTestId("tab-message").textContent).toBe("2 commits");
    expect(screen.getByText("ooooooo – mmmmmmm (both included)")).toBeTruthy();
  });

  it("a range the backend refuses shows the warning without Retry", async () => {
    const { tabs, reads } = setup({ auto: false });
    act(() => tabs.getState().open(M, { range: range([M, O]) }));
    await waitFor(() => expect(reads).toHaveLength(1));
    act(() =>
      reads[0].reject({
        code: "range_invalid",
        message: "The selected commits are not one line of history.",
      }),
    );
    await settle();
    expect(screen.getByText("The selected commits are not one line of history.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Retry" })).toBeNull();
  });

  it("the single tab and the range tab of the same newest commit keep their own details", async () => {
    const { tabs, reads } = setup();
    act(() => tabs.getState().open(M, { range: range([M, O]) }));
    await showing("m:f.txt");
    act(() => tabs.getState().open(M));
    await waitFor(() => expect(reads).toHaveLength(2));
    expect(reads[1]).toMatchObject({ oid: M.oid, base: P1 });
    expect(reads[1].range).toBeUndefined();
    expect(screen.getByTestId("commit-bar")).toBeTruthy();
  });
});

describe("CommitView: range base notice (Codex msg-007 item 4)", () => {
  const M = mk("m", [P1, P2]);
  const range = (rows: Commit[]): TabRange => ({
    ...commitRange(rows),
    oldestCommit: rows[rows.length - 1],
  });

  it("a range ending at a merge names the oldest commit's first parent, not the merge's", async () => {
    const { tabs } = setup();
    act(() => tabs.getState().open(M, { range: range([M, mk("o", [P2])]) }));
    await showing("m:f.txt");
    expect(
      screen.getByText("Compared with 2222222, the first parent of the oldest selected commit"),
    ).toBeTruthy();
    expect(screen.queryByText(/first parent 1111111/)).toBeNull();
  });

  it("a refused shallow range names no base (Codex msg-009 item 2)", async () => {
    const { tabs, reads } = setup({ auto: false });
    act(() => tabs.getState().open(M, { range: range([M, mk("r", [])]) }));
    await waitFor(() => expect(reads).toHaveLength(1));
    act(() =>
      reads[0].reject({
        code: "range_invalid",
        message: "The changes are not known: the selection reaches the end of this shallow clone.",
      }),
    );
    await settle();
    expect(screen.getByText(/the selection reaches the end of this shallow clone/)).toBeTruthy();
    expect(screen.queryByText(/^Compared with/)).toBeNull();
  });

  it("a root-inclusive range says it compares with the empty tree", async () => {
    const { tabs, reads } = setup();
    act(() => tabs.getState().open(M, { range: range([M, mk("r", [])]) }));
    await showing("m:f.txt");
    expect(reads[0].base).toBeNull();
    expect(
      screen.getByText("Compared with the empty tree: the oldest selected commit is a root commit"),
    ).toBeTruthy();
  });
});
