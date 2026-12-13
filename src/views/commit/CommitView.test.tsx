// @vitest-environment happy-dom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createDetailsStore, type DetailsDeps } from "../../app/details";
import { createFileDiffStore, type FileDiffDeps } from "../../app/fileDiff";
import { activeTab, createTabsStore, targetTab } from "../../app/tabs";
import { modalStore } from "../../app/modal";
import { change, fakeMonaco } from "../../test/fakeMonaco";
import { FOLD_MAX_CHANGES } from "../../diff/options";
import type {
  ChangedFile,
  Commit,
  CommitDetails,
  FileDiff,
  PathArg,
  SessionId,
} from "../../services/types";
import { keyLog } from "../../app/keyLog";
import CommitView from "./CommitView";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

const fake = fakeMonaco();
vi.mock("../../diff/monaco", async (importOriginal) => {
  const real = await importOriginal<typeof import("../../diff/monaco")>();
  return { languageFor: real.languageFor, loadMonaco: async () => fake.loaded };
});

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

const textDiff = (old: string | null, now: string | null): FileDiff => ({
  state: "text",
  old: old === null ? null : { oid: "o".repeat(40), kind: "file", size: old.length, text: old },
  new: now === null ? null : { oid: "n".repeat(40), kind: "file", size: now.length, text: now },
});

function setup(
  c: Commit,
  d: (c: Commit) => CommitDetails = details,
  diff: (path: PathArg, old: PathArg | null) => Promise<FileDiff> = async () => textDiff("a", "b"),
) {
  const diffReads: [string, string | null, string, string | null][] = [];
  const diffCloses: SessionId[] = [];
  const diffDeps: FileDiffDeps = {
    getFileDiff: (_i, _root, oid, base, path, old) => {
      diffReads.push([oid, base, path.text, old?.text ?? null]);
      return diff(path, old);
    },
    closeFileDiff: async (i) => {
      diffCloses.push(i);
    },
    nextIntent: async () => ({ epoch: 2, seq: 1 }),
    delayMs: 0,
  };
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
  const tabs = createTabsStore({ diffMode: "split" });
  const store = createDetailsStore("/r", deps);
  const fileDiff = createFileDiffStore("/r", diffDeps);
  render(<CommitView tabs={tabs} details={store} fileDiff={fileDiff} />);
  return { tabs, store, reads, closes, fileDiff, diffReads, diffCloses };
}

const settle = () => act(() => new Promise((r) => setTimeout(r, 10)));

describe("CommitView", () => {
  it("reads the details with the first parent as base and selects the first file in tree order", async () => {
    const c = commit([P1, P2]);
    const { tabs, reads } = setup(c);
    act(() => tabs.getState().open(c));
    await settle();
    await waitFor(() => expect(reads).toEqual([[c.oid, P1]]));
    expect(activeTab(tabs.getState())?.fileKey).toBe("u:src/u:a.ts");
    expect(screen.getByTestId("diff-file").textContent).toBe("src/a.ts");
    expect(screen.getByText("Changed files (3)")).toBeTruthy();
    expect(screen.getByText(`Compared with first parent ${P1.slice(0, 7)}`)).toBeTruthy();
  });

  it("an added file that becomes a rename after objects arrive reads its diff again (batch 2 review)", async () => {
    const c = commit([P1]);
    let complete = false;
    const added: ChangedFile = { ...file("new.txt"), status: "A", oldKind: undefined };
    const renamed: ChangedFile = { ...file("new.txt"), status: "R", oldPath: "old.txt" };
    const { tabs, diffReads } = setup(c, (x) =>
      complete
        ? details(x, { files: [renamed], totalFiles: 1 })
        : details(x, { files: [added], totalFiles: 1, notes: ["lines_unavailable"] }),
    );
    act(() => tabs.getState().open(c));
    await settle();
    await waitFor(() => expect(diffReads).toEqual([[c.oid, P1, "new.txt", null]]));
    const other = commit([P1], { oid: "f".repeat(40), subject: "Other" });
    act(() => tabs.getState().open(other));
    await settle();
    complete = true;
    act(() => tabs.getState().activate(c.oid));
    await settle();
    await waitFor(() => expect(diffReads.at(-1)).toEqual([c.oid, P1, "new.txt", "old.txt"]));
  });

  it("a tab opened with a file keeps that file", async () => {
    const c = commit([P1]);
    const { tabs } = setup(c);
    act(() => tabs.getState().open(c, { fileKey: "u:z.txt" }));
    await settle();
    expect(activeTab(tabs.getState())?.fileKey).toBe("u:z.txt");
    expect(screen.getByTestId("diff-file").textContent).toBe("z.txt");
  });

  it("reads the selected file's diff and shows the column titles", async () => {
    const c = commit([P1]);
    const renamed = { ...file("src/new.ts"), status: "R" as const, oldPath: "src/old.ts" };
    const { tabs, diffReads } = setup(c, (x) => details(x, { files: [renamed] }));
    act(() => tabs.getState().open(c));
    await settle();
    await waitFor(() => expect(diffReads).toEqual([[c.oid, P1, "src/new.ts", "src/old.ts"]]));
    expect(screen.getByText(/← src\/old.ts/)).toBeTruthy();
    expect((await screen.findByText(/^Parent ·/)).textContent).toBe(
      `Parent · ${P1.slice(0, 7)} · src/old.ts`,
    );
    expect(screen.getByText(/^Commit ·/).textContent).toBe(`Commit · ${c.oid.slice(0, 7)}`);
    await waitFor(() => expect(fake.editors.at(-1)?.model?.original.text).toBe("a"));
    const editor = fake.editors[fake.editors.length - 1];
    fireEvent.click(screen.getByRole("button", { name: "Inline" }));
    expect(tabs.getState().diffMode).toBe("inline");
    expect(editor.options.renderSideBySide).toBe(false);
    expect(screen.queryByText(/^Parent ·/)).toBeNull();
    expect(editor.options.diffWordWrap).toBe("off");
    const wrap = screen.getByRole("button", { name: "Wrap" });
    expect(wrap.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(wrap);
    expect(tabs.getState().diffWrap).toBe(true);
    expect(wrap.getAttribute("aria-pressed")).toBe("true");
    expect(editor.options.diffWordWrap).toBe("on");
    fireEvent.click(screen.getByRole("button", { name: "Side by side" }));
    expect(editor.options).toMatchObject({
      renderSideBySide: true,
      diffWordWrap: "on",
      wordWrapOverride2: "inherit",
    });
  });

  it("shows added and deleted column titles", async () => {
    const c = commit([P1]);
    const { tabs } = setup(c, details, async (p) =>
      p.text === "z.txt" ? textDiff(null, "x") : textDiff("x", null),
    );
    act(() => tabs.getState().open(c, { fileKey: "u:z.txt" }));
    await settle();
    expect(await screen.findByText("File did not exist")).toBeTruthy();
    act(() => tabs.getState().selectFile("u:src/u:a.ts"));
    await settle();
    expect(await screen.findByText("File deleted")).toBeTruthy();
  });

  it("binary, too large, unavailable and error states replace the editor", async () => {
    const c = commit([P1]);
    const side = (size: number | null) => ({ oid: "o".repeat(40), kind: "file" as const, size });
    const answers: Record<string, () => Promise<FileDiff>> = {
      "z.txt": async () => ({ state: "binary", old: side(1000), new: side(2048) }),
      "src/a.ts": async () => ({ state: "too_large", old: side(5), new: side(12_897_485) }),
      "src/b.ts": async () => ({ state: "unavailable", old: side(null), new: side(null) }),
    };
    let fail = true;
    const { tabs } = setup(c, details, (p) => {
      if (p.text === "src/b.ts" && fail) {
        fail = false;
        return Promise.reject({ code: "git_failed", message: "boom" });
      }
      return answers[p.text]();
    });
    act(() => tabs.getState().open(c, { fileKey: "u:z.txt" }));
    await settle();
    await waitFor(() =>
      expect(screen.getByTestId("diff-state").textContent).toBe(
        "Binary file — not shown (1000 B → 2.0 KB)",
      ),
    );
    act(() => tabs.getState().selectFile("u:src/u:a.ts"));
    await settle();
    await waitFor(() =>
      expect(screen.getByTestId("diff-state").textContent).toBe(
        "This file is too large to show (12.3 MB; limit 8 MB)",
      ),
    );
    act(() => tabs.getState().selectFile("u:src/u:b.ts"));
    await settle();
    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("boom"));
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await settle();
    await waitFor(() =>
      expect(screen.getByTestId("diff-state").textContent).toBe(
        "The file content is not in this partial clone.",
      ),
    );
  });

  it("too many lines replaces the editor with both counts and no editor content", async () => {
    const c = commit([P1]);
    const side = (lines: number) => ({
      oid: "o".repeat(40),
      kind: "file" as const,
      size: lines * 7,
      lines,
    });
    const { tabs } = setup(c, details, async () => ({
      state: "too_many_lines",
      old: side(150_000),
      new: side(300_000),
    }));
    act(() => tabs.getState().open(c, { fileKey: "u:z.txt" }));
    await settle();
    await waitFor(() =>
      expect(screen.getByTestId("diff-state").textContent).toBe(
        "This file has too many lines to compare (300,000 lines; limit 200,000)",
      ),
    );
    expect(fake.editors.at(-1)?.model ?? null).toBeNull();
  });

  it("the editor host marks the empty side of an added or deleted file, not of a modified one", async () => {
    const c = commit([P1]);
    const { tabs } = setup(c, details, async (p) =>
      p.text === "z.txt"
        ? textDiff(null, "x")
        : p.text === "src/a.ts"
          ? textDiff("x", null)
          : textDiff("x", "y"),
    );
    const host = () => screen.getByTestId("diff-editor").className;
    act(() => tabs.getState().open(c, { fileKey: "u:z.txt" }));
    await waitFor(() => expect(host()).toContain("gv-no-old"));
    expect(host()).not.toContain("gv-no-new");
    act(() => tabs.getState().selectFile("u:src/u:a.ts"));
    await waitFor(() => expect(host()).toContain("gv-no-new"));
    expect(host()).not.toContain("gv-no-old");
    act(() => tabs.getState().selectFile("u:src/u:b.ts"));
    await waitFor(() => expect(fake.editors.at(-1)?.model?.modified.text).toBe("y"));
    expect(host()).not.toMatch(/gv-no-/);
  });

  it("replacing the commit stops a pending file read before the new details arrive (batch 2 review)", async () => {
    const c = commit([P1]);
    let answer: ((d: FileDiff) => void) | null = null;
    const { tabs, fileDiff, diffCloses, store } = setup(
      c,
      details,
      () => new Promise((r) => (answer = r)),
    );
    act(() => tabs.getState().open(c));
    await settle();
    await waitFor(() => expect(answer).not.toBeNull());
    const next = commit([P1], { oid: "e".repeat(40), subject: "Empty commit" });
    act(() => tabs.getState().open(next));
    await settle();
    act(() =>
      store.setState({ details: details(next, { files: [], totalFiles: 0 }), loading: false }),
    );
    act(() => answer?.(textDiff("a", "b")));
    await settle();
    expect(diffCloses).toHaveLength(1);
    expect(fileDiff.getState()).toMatchObject({ key: null, diff: null });
  });

  it("closing the tab while a diff read is pending closes it and drops the late result", async () => {
    const c = commit([P1]);
    let answer: ((d: FileDiff) => void) | null = null;
    const { tabs, fileDiff, diffCloses } = setup(
      c,
      details,
      () => new Promise((r) => (answer = r)),
    );
    act(() => tabs.getState().open(c));
    await settle();
    expect(answer).not.toBeNull();
    act(() => tabs.getState().close());
    await settle();
    expect(diffCloses).toHaveLength(1);
    act(() => answer?.(textDiff("a", "b")));
    await settle();
    expect(fileDiff.getState()).toMatchObject({ key: null, diff: null });
  });

  it("a root commit reads with base null", async () => {
    const c = commit([]);
    const { tabs, reads } = setup(c);
    act(() => tabs.getState().open(c));
    await settle();
    await waitFor(() => expect(reads).toEqual([[c.oid, null]]));
  });

  it("a click selects a file; the filter keeps matching rows", async () => {
    const c = commit([P1]);
    const { tabs } = setup(c);
    act(() => tabs.getState().open(c));
    await settle();
    fireEvent.click(screen.getByText("z.txt"));
    expect(activeTab(tabs.getState())?.fileKey).toBe("u:z.txt");
    fireEvent.change(screen.getByLabelText("Filter files"), { target: { value: "A.T" } });
    expect(activeTab(tabs.getState())?.filter).toBe("A.T");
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

  describe("navigation and keys (Task 5)", () => {
    const lastEditor = () => fake.editors[fake.editors.length - 1];
    async function shown(c: Commit, fileKey?: string) {
      const r = setup(c);
      act(() => r.tabs.getState().open(c, { fileKey }));
      await settle();
      await waitFor(() => expect(lastEditor()?.model?.original.text).toBe("a"));
      return r;
    }
    const fire = (changes: ReturnType<typeof change>[], quit = false) =>
      act(() => {
        const e = lastEditor();
        e.changes = changes;
        e.quitEarly = quit;
        e.fire();
      });
    const counter = () => screen.getByTestId("change-counter").textContent;
    const key = (k: string, init: KeyboardEventInit = {}, target: Element | Window = window) =>
      act(() => {
        fireEvent.keyDown(target, { key: k, ...init });
      });

    it("the counter starts at – / N, moves, stops at both ends, marks and reveals the change", async () => {
      const c = commit([P1]);
      const { tabs } = await shown(c, "u:src/u:a.ts");
      fire([change(2, 2), change(9, 8, true), change(20, 19)]);
      expect(counter()).toBe("– / 3");
      const next = screen.getByRole("button", { name: "Next change" }) as HTMLButtonElement;
      const prev = screen.getByRole("button", { name: "Previous change" }) as HTMLButtonElement;
      expect([prev.disabled, next.disabled]).toEqual([false, false]);
      expect(lastEditor().marks).toEqual({ original: [], modified: [] });
      fireEvent.click(next);
      expect(counter()).toBe("1 / 3");
      expect(prev.disabled).toBe(true);
      expect(lastEditor().marks.modified).toEqual(["2-2 gv-current-change"]);
      fireEvent.click(next);
      expect(lastEditor().marks).toEqual({ original: ["9-9 gv-current-change"], modified: [] });
      fireEvent.click(next);
      expect(counter()).toBe("3 / 3");
      expect(next.disabled).toBe(true);
      fireEvent.click(next);
      expect(counter()).toBe("3 / 3");
      expect(lastEditor().revealed).toEqual(["modified 2", "original 9", "modified 19"]);
      expect(lastEditor().marks.modified).toEqual(["19-19 gv-current-change"]);
      fireEvent.click(prev);
      expect(counter()).toBe("2 / 3");
      act(() => tabs.getState().selectFile("u:z.txt"));
      await settle();
      fire([change(1, 1), change(4, 4)]);
      expect(counter()).toBe("– / 2");
      expect(lastEditor().marks).toEqual({ original: [], modified: [] });
    });

    it("⌥↑ from the start goes to the last change; ⌥↓ to the first", async () => {
      await shown(commit([P1]), "u:src/u:a.ts");
      fire([change(2, 2), change(5, 5), change(9, 9)]);
      key("ArrowUp", { altKey: true });
      expect(counter()).toBe("3 / 3");
      expect(lastEditor().marks.modified).toEqual(["9-9 gv-current-change"]);
    });

    it("⌥↑ ⌥↓ go through the changes from inside the editor and from the tree; not from the filter", async () => {
      await shown(commit([P1]), "u:src/u:a.ts");
      fire([change(2, 2), change(5, 5)]);
      const inside = document.createElement("textarea");
      const wrapper = document.createElement("div");
      wrapper.className = "monaco-editor";
      wrapper.appendChild(inside);
      screen.getByTestId("diff-editor").appendChild(wrapper);
      key("ArrowDown", { altKey: true }, inside);
      expect(counter()).toBe("1 / 2");
      key("ArrowDown", { altKey: true }, screen.getByRole("tree"));
      expect(counter()).toBe("2 / 2");
      key("ArrowUp", { altKey: true });
      expect(counter()).toBe("1 / 2");
      key("ArrowDown", { altKey: true }, screen.getByLabelText("Filter files"));
      expect(counter()).toBe("1 / 2");
    });

    it("⌥↓ and ↓ do not act behind an open panel", async () => {
      const { tabs } = await shown(commit([P1]), "u:src/u:a.ts");
      fire([change(2, 2), change(5, 5)]);
      modalStore.getState().open("shortcuts");
      try {
        key("ArrowDown", { altKey: true });
        expect(counter()).toBe("– / 2");
        key("ArrowDown");
        expect(targetTab(tabs.getState())?.fileKey).toBe("u:src/u:a.ts");
      } finally {
        modalStore.getState().close();
      }
      key("ArrowDown", { altKey: true });
      expect(counter()).toBe("1 / 2");
    });

    it("the key log records the target, the flags and the decision", async () => {
      const lines: string[] = [];
      keyLog.on = true;
      keyLog.write = (l) => lines.push(l);
      try {
        await shown(commit([P1]), "u:src/u:a.ts");
        fire([change(2, 2), change(5, 5)]);
        const inside = document.createElement("textarea");
        const wrapper = document.createElement("div");
        wrapper.className = "monaco-editor";
        wrapper.appendChild(inside);
        screen.getByTestId("diff-editor").appendChild(wrapper);
        key("ArrowDown", { altKey: true }, inside);
        key("ArrowDown", {}, screen.getByRole("tree"));
        key("ArrowDown", { altKey: true }, screen.getByLabelText("Filter files"));
        expect(lines).toHaveLength(3);
        expect(lines[0]).toMatch(
          /^key: "ArrowDown" code .* mods \[⌥\] target textarea \(in \.monaco-editor\); defaultPrevented false → true; change$/,
        );
        expect(lines[1]).toMatch(/target .*; defaultPrevented false → true; file$/);
        expect(lines[2]).toMatch(
          /target input.*; defaultPrevented false → false; ignored: text field$/,
        );
      } finally {
        keyLog.on = false;
      }
    });

    it("the 'too long' notice shows when Monaco quit early", async () => {
      await shown(commit([P1]), "u:src/u:a.ts");
      fire([change(1, 1)], true);
      expect(screen.getByText(/The diff took too long/)).toBeTruthy();
    });

    it("says why a file with more than FOLD_MAX_CHANGES changes is not folded", async () => {
      const { tabs } = await shown(commit([P1]), "u:src/u:a.ts");
      const many = (n: number) => Array.from({ length: n }, (_, i) => change(2 * i + 1, 2 * i + 1));
      const notice = () => screen.queryByText(/Unchanged lines are not folded/);
      fire(many(FOLD_MAX_CHANGES));
      expect(notice()).toBeNull();
      fire(many(FOLD_MAX_CHANGES + 1));
      expect(notice()?.textContent).toBe(
        "Unchanged lines are not folded: this file has more than 1,000 changes.",
      );
      fire(many(FOLD_MAX_CHANGES + 1), true);
      expect(notice()).toBeNull();
      expect(screen.getByText(/The diff took too long/)).toBeTruthy();
      fire(many(FOLD_MAX_CHANGES + 1));
      expect(notice()).toBeTruthy();
      act(() => tabs.getState().selectFile("u:src/u:b.ts"));
      expect(notice()).toBeNull();
    });

    it("↑ ↓ move over the visible file rows; not from the filter or the editor", async () => {
      const c = commit([P1]);
      const { tabs } = await shown(c, "u:src/u:a.ts");
      const at = () => targetTab(tabs.getState())?.fileKey;
      key("ArrowDown");
      expect(at()).toBe("u:src/u:b.ts");
      key("ArrowDown");
      expect(at()).toBe("u:z.txt");
      key("ArrowDown");
      expect(at()).toBe("u:z.txt");
      act(() => tabs.getState().toggleFolder("u:src"));
      key("ArrowUp");
      expect(at()).toBe("u:z.txt");
      act(() => tabs.getState().toggleFolder("u:src"));
      act(() => tabs.getState().setFilter("a.ts"));
      act(() => tabs.getState().selectFile("u:z.txt"));
      key("ArrowUp");
      expect(at()).toBe("u:src/u:a.ts");
      act(() => tabs.getState().setFilter(""));
      key("ArrowDown", {}, screen.getByLabelText("Filter files"));
      expect(at()).toBe("u:src/u:a.ts");
      const inside = document.createElement("textarea");
      const wrapper = document.createElement("div");
      wrapper.className = "monaco-editor";
      wrapper.appendChild(inside);
      screen.getByTestId("diff-editor").appendChild(wrapper);
      key("ArrowDown", {}, inside);
      expect(at()).toBe("u:src/u:a.ts");
      act(() => tabs.getState().activate("history"));
      key("ArrowDown");
      expect(at()).toBe("u:src/u:a.ts");
    });

    it("shows the line-ending notice for a CRLF → LF file", async () => {
      const c = commit([P1]);
      const { tabs } = setup(c, details, async () => textDiff("a\r\nb\r\n", "a\nb\n"));
      act(() => tabs.getState().open(c));
      await settle();
      expect(await screen.findByText("Only line endings changed: CRLF → LF")).toBeTruthy();
    });
  });
});
