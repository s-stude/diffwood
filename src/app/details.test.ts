import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AppError, CommitDetails, SessionId } from "../services/types";
import { createDetailsStore, type DetailsDeps } from "./details";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

type Read = {
  intent: SessionId;
  oid: string;
  resolve: (d: CommitDetails) => void;
  reject: (e: unknown) => void;
};

const details = (oid: string): CommitDetails => ({
  oid,
  parents: [],
  author: { name: "Ann", email: "a@x", time: 1 },
  committer: { name: "Ann", email: "a@x", time: 1 },
  message: oid,
  base: null,
  files: [],
  totalFiles: 0,
  additions: 0,
  deletions: 0,
  notes: [],
});

const cancelled: AppError = { code: "cancelled", message: "replaced" };

function setup() {
  const reads: Read[] = [];
  const closes: SessionId[] = [];
  let seq = 0;
  const deps: DetailsDeps = {
    getCommitDetails: (intent, _root, oid) =>
      new Promise((resolve, reject) => reads.push({ intent, oid, resolve, reject })),
    closeDetails: async (intent) => {
      closes.push(intent);
    },
    nextIntent: async () => ({ epoch: 1, seq: ++seq }),
  };
  const store = createDetailsStore("/r", deps);
  // A close cancels every read whose intent is older (as the Rust slot does).
  const settle = () => {
    for (const r of reads) {
      if (closes.some((c) => c.seq > r.intent.seq)) r.reject(cancelled);
    }
  };
  return { store, reads, closes, settle };
}

const flush = async () => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
};

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("details store", () => {
  it("five shows within 50 ms read only the last key", async () => {
    const { store, reads } = setup();
    for (const oid of ["a", "b", "c", "d", "e"]) {
      store.getState().show(oid, null);
      await vi.advanceTimersByTimeAsync(10);
    }
    expect(store.getState().loading).toBe(true);
    await vi.advanceTimersByTimeAsync(50);
    expect(reads.map((r) => r.oid)).toEqual(["e"]);
    reads[0].resolve(details("e"));
    await flush();
    expect(store.getState().details?.oid).toBe("e");
    expect(store.getState().loading).toBe(false);
  });

  it("the same key again does nothing", async () => {
    const { store, reads } = setup();
    store.getState().show("a", null);
    await vi.advanceTimersByTimeAsync(60);
    store.getState().show("a", null);
    await vi.advanceTimersByTimeAsync(60);
    expect(reads).toHaveLength(1);
  });

  it("a slow first result after a second show is dropped; cancelled is silent", async () => {
    const { store, reads, closes } = setup();
    store.getState().show("a", null);
    await vi.advanceTimersByTimeAsync(60);
    store.getState().show("b", null);
    expect(closes).toHaveLength(0);
    await flush();
    expect(closes).toHaveLength(1);
    reads[0].resolve(details("a"));
    await flush();
    expect(store.getState().details).toBeNull();
    await vi.advanceTimersByTimeAsync(60);
    reads[1].reject(cancelled);
    await flush();
    expect(store.getState().error).toBeNull();
    expect(store.getState().loading).toBe(true);
  });

  it("an error shows, and retry reads again at once", async () => {
    const { store, reads } = setup();
    store.getState().show("a", "p");
    await vi.advanceTimersByTimeAsync(60);
    reads[0].reject({ code: "git_failed", message: "boom" });
    await flush();
    expect(store.getState().error?.message).toBe("boom");
    expect(store.getState().loading).toBe(false);
    store.getState().retry();
    await flush();
    expect(reads).toHaveLength(2);
    expect(store.getState().error).toBeNull();
    reads[1].resolve(details("a"));
    await flush();
    expect(store.getState().details?.oid).toBe("a");
  });

  it("clear() and dispose() send close_details and drop a late result", async () => {
    const { store, reads, closes } = setup();
    store.getState().show("a", null);
    await vi.advanceTimersByTimeAsync(60);
    store.getState().clear();
    await flush();
    expect(closes).toHaveLength(1);
    expect(closes[0].seq).toBeGreaterThan(reads[0].intent.seq);
    reads[0].resolve(details("a"));
    await flush();
    expect(store.getState()).toMatchObject({ key: null, details: null, loading: false });

    store.getState().show("b", null);
    await vi.advanceTimersByTimeAsync(60);
    store.getState().dispose();
    await flush();
    expect(closes).toHaveLength(2);
    reads[1].resolve(details("b"));
    await flush();
    expect(store.getState().details).toBeNull();
    store.getState().show("c", null);
    await vi.advanceTimersByTimeAsync(60);
    expect(reads).toHaveLength(2);
  });

  it("a held arrow key over a slow read: one close at once, no other close, only the last read publishes", async () => {
    const { store, reads, closes, settle } = setup();
    store.getState().show("k0", null);
    await vi.advanceTimersByTimeAsync(60);
    expect(reads).toHaveLength(1);
    let step = 0;
    for (let t = 0; t < 1200; t += 33) {
      store.getState().show(`k${++step}`, null);
      await vi.advanceTimersByTimeAsync(1);
      settle();
      await vi.advanceTimersByTimeAsync(32);
      if (step === 1) {
        expect(closes).toHaveLength(1);
        await flush();
      }
    }
    // The old read ended with `cancelled` long before the steps stopped.
    expect(reads).toHaveLength(1);
    expect(store.getState().details).toBeNull();
    expect(store.getState().error).toBeNull();
    await vi.advanceTimersByTimeAsync(60);
    expect(closes).toHaveLength(1);
    expect(reads).toHaveLength(2);
    expect(reads[1].oid).toBe(`k${step}`);
    expect(reads[1].intent.seq).toBeGreaterThan(closes[0].seq);
    reads[1].resolve(details(`k${step}`));
    await flush();
    expect(store.getState().details?.oid).toBe(`k${step}`);
  });
});
