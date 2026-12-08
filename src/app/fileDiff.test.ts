import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AppError, FileDiff, SessionId } from "../services/types";
import { createFileDiffStore, type FileDiffDeps, type FileDiffRequest } from "./fileDiff";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

type Read = {
  intent: SessionId;
  path: string;
  resolve: (d: FileDiff) => void;
  reject: (e: unknown) => void;
};

const text = (t: string): FileDiff => ({
  state: "text",
  old: null,
  new: { oid: "a".repeat(40), kind: "file", size: t.length, text: t, encoding: "utf-8" },
});
const req = (path: string): FileDiffRequest => ({
  oid: "c".repeat(40),
  base: null,
  path: { text: path },
  oldPath: null,
});
const cancelled: AppError = { code: "cancelled", message: "replaced" };

function setup() {
  const reads: Read[] = [];
  const closes: SessionId[] = [];
  let seq = 0;
  const deps: FileDiffDeps = {
    getFileDiff: (intent, _root, _oid, _base, path) =>
      new Promise((resolve, reject) => reads.push({ intent, path: path.text, resolve, reject })),
    closeFileDiff: async (intent) => {
      closes.push(intent);
    },
    nextIntent: async () => ({ epoch: 1, seq: ++seq }),
  };
  return { store: createFileDiffStore("/r", deps), reads, closes };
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
