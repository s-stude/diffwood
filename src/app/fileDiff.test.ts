import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AppError, FileDiff, SessionId } from "../services/types";
import {
  createFileDiffStore,
  DIFF_ENTRY_BYTES,
  diffKey,
  estimateDiffBytes,
  type FileDiffDeps,
  type FileDiffOptions,
  type FileDiffRequest,
} from "./fileDiff";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

type Read = {
  intent: SessionId;
  path: string;
  base: string | null;
  resolve: (d: FileDiff) => void;
  reject: (e: unknown) => void;
};

const text = (t: string): FileDiff => ({
  state: "text",
  old: null,
  new: { oid: "a".repeat(40), kind: "file", size: t.length, text: t, encoding: "utf-8" },
});
const req = (path: string, base: string | null = null): FileDiffRequest => ({
  oid: "c".repeat(40),
  base,
  path: { text: path },
  oldPath: null,
});
const cancelled: AppError = { code: "cancelled", message: "replaced" };

// `held`: each intent waits until the test calls the resolver it pushes to `intents`.
function setup(options?: FileDiffOptions, held = false) {
  const reads: Read[] = [];
  const closes: SessionId[] = [];
  const intents: (() => void)[] = [];
  let seq = 0;
  const deps: FileDiffDeps = {
    getFileDiff: (intent, _root, _oid, base, path) =>
      new Promise((resolve, reject) =>
        reads.push({ intent, path: path.text, base, resolve, reject }),
      ),
    closeFileDiff: async (intent) => {
      closes.push(intent);
    },
    nextIntent: async () => {
      const intent = { epoch: 1, seq: ++seq };
      if (held) await new Promise<void>((r) => intents.push(r));
      return intent;
    },
  };
  return { store: createFileDiffStore("/r", deps, options), reads, closes, intents };
}

const flush = async () => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
};

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("file diff store", () => {
  it("five shows within 50 ms read only the last file", async () => {
    const { store, reads, closes } = setup();
    for (const p of ["a", "b", "c", "d", "e"]) {
      store.getState().show(p, req(p));
      vi.advanceTimersByTime(10);
    }
    expect(reads).toHaveLength(0);
    vi.advanceTimersByTime(50);
    await flush();
    expect(reads.map((r) => r.path)).toEqual(["e"]);
    expect(closes).toHaveLength(0);
    reads[0].resolve(text("E"));
    await flush();
    expect(store.getState()).toMatchObject({ key: "e", loading: false, error: null });
    expect(store.getState().diff?.new?.text).toBe("E");
  });

  it("a key change while a read is active closes it at once; its late answer is dropped", async () => {
    const { store, reads, closes } = setup();
    store.getState().show("a", req("a"));
    vi.advanceTimersByTime(50);
    await flush();
    store.getState().show("b", req("b"));
    await flush();
    expect(closes).toHaveLength(1);
    reads[0].resolve(text("A"));
    await flush();
    expect(store.getState().diff).toBeNull();
    expect(store.getState().loading).toBe(true);
  });

  it("cancelled is silent; other errors show; retry reads again", async () => {
    const { store, reads } = setup();
    store.getState().show("a", req("a"));
    vi.advanceTimersByTime(50);
    await flush();
    reads[0].reject(cancelled);
    await flush();
    expect(store.getState().error).toBeNull();
    store.getState().retry();
    await flush();
    reads[1].reject({ code: "git_failed", message: "boom" });
    await flush();
    expect(store.getState().error?.message).toBe("boom");
    store.getState().retry();
    await flush();
    expect(reads).toHaveLength(3);
    reads[2].resolve(text("A"));
    await flush();
    expect(store.getState()).toMatchObject({ error: null, loading: false });
  });

  it("clear while a read is pending closes it and drops the late result", async () => {
    const { store, reads, closes } = setup();
    store.getState().clear();
    expect(closes).toHaveLength(0);
    store.getState().show("a", req("a"));
    vi.advanceTimersByTime(50);
    await flush();
    store.getState().clear();
    await flush();
    expect(closes).toHaveLength(1);
    reads[0].resolve(text("A"));
    await flush();
    expect(store.getState()).toMatchObject({ key: null, diff: null, loading: false });
  });

  it("dispose closes and ignores later calls", async () => {
    const { store, reads, closes } = setup();
    store.getState().show("a", req("a"));
    store.getState().dispose();
    await flush();
    expect(closes).toHaveLength(1);
    vi.advanceTimersByTime(100);
    store.getState().show("b", req("b"));
    await flush();
    expect(reads).toHaveLength(0);
  });
});

describe("file diff cache", () => {
  type Store = ReturnType<typeof setup>["store"];
  const show = async (store: Store, path: string, base: string | null = null) => {
    store.getState().show(diffKey("c".repeat(40), base, `u:${path}`), req(path, base));
    vi.advanceTimersByTime(50);
    await flush();
  };
  const loaded = async (store: Store, reads: Read[], path: string, diff: FileDiff) => {
    await show(store, path);
    reads[reads.length - 1].resolve(diff);
    await flush();
  };

  it("a cached file shows at once with no read; the same file with another parent is a miss", async () => {
    const { store, reads } = setup();
    await loaded(store, reads, "a", text("A"));
    await loaded(store, reads, "b", text("B"));
    store.getState().show(diffKey("c".repeat(40), null, "u:a"), req("a"));
    expect(store.getState()).toMatchObject({ loading: false, error: null });
    expect(store.getState().diff?.new?.text).toBe("A");
    vi.advanceTimersByTime(100);
    await flush();
    expect(reads).toHaveLength(2);
    await show(store, "a", "p2");
    expect(reads.map((r) => [r.path, r.base])).toEqual([
      ["a", null],
      ["b", null],
      ["a", "p2"],
    ]);
  });

  it("cached A interrupts pending B; B's late result neither shows nor enters the cache", async () => {
    const { store, reads, closes } = setup();
    await loaded(store, reads, "a", text("A"));
    await show(store, "b");
    await show(store, "a");
    expect(closes).toHaveLength(1);
    reads[1].resolve(text("B"));
    await flush();
    expect(store.getState().diff?.new?.text).toBe("A");
    await show(store, "b");
    expect(reads.map((r) => r.path)).toEqual(["a", "b", "b"]);
  });

  it("a delayed intent after clear() or dispose() starts no read", async () => {
    for (const end of ["clear", "dispose"] as const) {
      const { store, reads, intents } = setup({}, true);
      await show(store, "a");
      expect(intents).toHaveLength(1);
      store.getState()[end]();
      intents[0]();
      await flush();
      expect(reads).toHaveLength(0);
    }
  });

  it("an unavailable diff is not cached; the next show reads the text", async () => {
    const { store, reads } = setup();
    await loaded(store, reads, "a", { state: "unavailable", old: null, new: null });
    await loaded(store, reads, "b", text("B"));
    await loaded(store, reads, "a", text("A"));
    expect(store.getState().diff?.state).toBe("text");
    await show(store, "b");
    await show(store, "a");
    expect(reads.map((r) => r.path)).toEqual(["a", "b", "a"]);
  });

  it("over the budget the least recently shown file goes first; the current one stays", async () => {
    const big = text("x".repeat(10_000));
    const size = estimateDiffBytes(big);
    expect(size).toBe(20_000 + DIFF_ENTRY_BYTES);
    const { store, reads } = setup({ cacheBudget: size + DIFF_ENTRY_BYTES + 100 });
    await loaded(store, reads, "a", big);
    await loaded(store, reads, "b", text("B"));
    await loaded(store, reads, "c", text("C"));
    await show(store, "a");
    expect(reads).toHaveLength(3);
    await loaded(store, reads, "d", text("D"));
    await show(store, "c");
    await show(store, "a");
    expect(reads.map((r) => r.path)).toEqual(["a", "b", "c", "d"]);
    await show(store, "b");
    expect(reads.map((r) => r.path)).toEqual(["a", "b", "c", "d", "b"]);
  });

  it("an oversized current diff goes when clear() drops the key", async () => {
    const { store, reads } = setup({ cacheBudget: 10 });
    await loaded(store, reads, "a", text("A"));
    store.getState().clear();
    await show(store, "a");
    expect(reads.map((r) => r.path)).toEqual(["a", "a"]);
  });

  it("errors and cancelled are not cached", async () => {
    const { store, reads } = setup();
    await show(store, "a");
    reads[0].reject({ code: "git_failed", message: "boom" });
    await flush();
    await show(store, "b");
    reads[1].reject(cancelled);
    await flush();
    await show(store, "a");
    await show(store, "b");
    expect(reads.map((r) => r.path)).toEqual(["a", "b", "a", "b"]);
  });

  it("retry after a cache hit reads the requested file", async () => {
    const { store, reads } = setup();
    await loaded(store, reads, "a", text("A"));
    await loaded(store, reads, "b", text("B"));
    await show(store, "a");
    store.getState().retry();
    await flush();
    expect(reads.map((r) => r.path)).toEqual(["a", "b", "a"]);
  });

  it("a failed retry after a cached success does not bring the old diff back", async () => {
    const { store, reads } = setup();
    await loaded(store, reads, "a", text("A"));
    await loaded(store, reads, "b", text("B"));
    await show(store, "a");
    store.getState().retry();
    await flush();
    reads[2].reject({ code: "git_failed", message: "boom" });
    await flush();
    expect(store.getState().error?.message).toBe("boom");
    await show(store, "b");
    await show(store, "a");
    expect(reads.map((r) => r.path)).toEqual(["a", "b", "a", "a"]);
  });

  describe("the request identity (batch 2 review)", () => {
    const K = diffKey("c".repeat(40), null, "u:new.txt");
    const at = (oldPath: FileDiffRequest["oldPath"], bytes?: string): FileDiffRequest => ({
      oid: "c".repeat(40),
      base: null,
      path: bytes ? { text: "new.txt", bytes } : { text: "new.txt" },
      oldPath,
    });
    const renamed: FileDiff = {
      state: "text",
      old: { oid: "b".repeat(40), kind: "file", size: 3, text: "OLD", encoding: "utf-8" },
      new: text("NEW").new,
    };

    it("an added file that later shows as a rename reads again after a tab switch", async () => {
      const { store, reads } = setup();
      store.getState().show(K, at(null));
      vi.advanceTimersByTime(50);
      await flush();
      reads[0].resolve(text("NEW"));
      await flush();
      await show(store, "other");
      reads[1].resolve(text("O"));
      await flush();
      store.getState().show(K, at({ text: "old.txt" }));
      expect(store.getState()).toMatchObject({ key: K, diff: null, loading: true });
      vi.advanceTimersByTime(50);
      await flush();
      expect(reads).toHaveLength(3);
      reads[2].resolve(renamed);
      await flush();
      expect(store.getState().diff?.old?.text).toBe("OLD");
    });

    it("a changed old path for the current key reads again", async () => {
      const { store, reads, closes } = setup();
      store.getState().show(K, at(null));
      vi.advanceTimersByTime(50);
      await flush();
      store.getState().show(K, at({ text: "old.txt" }));
      await flush();
      expect(closes).toHaveLength(1);
      vi.advanceTimersByTime(50);
      await flush();
      expect(reads).toHaveLength(2);
      store.getState().show(K, at({ text: "old.txt" }));
      vi.advanceTimersByTime(50);
      await flush();
      expect(reads).toHaveLength(2);
    });

    it("two old byte paths with the same display text are different requests", async () => {
      const { store, reads } = setup();
      store.getState().show(K, at({ text: "o?.txt", bytes: "6fe92e747874" }));
      vi.advanceTimersByTime(50);
      await flush();
      reads[0].resolve(renamed);
      await flush();
      await show(store, "other");
      store.getState().show(K, at({ text: "o?.txt", bytes: "6ff12e747874" }));
      vi.advanceTimersByTime(50);
      await flush();
      expect(reads).toHaveLength(3);
      expect(reads[2].path).toBe("new.txt");
    });
  });
});
