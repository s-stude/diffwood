import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AppError, CommitDetails, SessionId } from "../services/types";
import {
  createDetailsStore,
  ENTRY_BYTES,
  estimateBytes,
  type DetailsDeps,
  type DetailsOptions,
} from "./details";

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

function setup(options?: DetailsOptions) {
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
  const store = createDetailsStore("/r", deps, options);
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

describe("details cache (commit tabs)", () => {
  const show = async (
    store: ReturnType<typeof setup>["store"],
    oid: string,
    base: string | null = null,
  ) => {
    store.getState().show(oid, base);
    vi.advanceTimersByTime(50);
    await flush();
  };

  it("A → B → A: B's pending read is closed and A's cached result shows with no read", async () => {
    const { store, reads, closes, settle } = setup({ cache: {} });
    await show(store, "a");
    reads[0].resolve(details("a"));
    await flush();
    await show(store, "b");
    expect(reads.map((r) => r.oid)).toEqual(["a", "b"]);
    store.getState().show("a", null);
    expect(store.getState()).toMatchObject({ loading: false, error: null });
    expect(store.getState().details?.oid).toBe("a");
    await flush();
    expect(closes).toHaveLength(1);
    settle();
    await flush();
    vi.advanceTimersByTime(100);
    await flush();
    expect(reads).toHaveLength(2);
    expect(store.getState().details?.oid).toBe("a");
  });

  it("a late result of a closed read is dropped after a cache hit", async () => {
    const { store, reads } = setup({ cache: {} });
    await show(store, "a");
    reads[0].resolve(details("a"));
    await flush();
    await show(store, "b");
    store.getState().show("a", null);
    reads[1].resolve(details("b"));
    await flush();
    expect(store.getState().details?.oid).toBe("a");
  });

  it("the cache key is the OID and the base", async () => {
    const { store, reads } = setup({ cache: {} });
    await show(store, "a", "p1");
    reads[0].resolve({ ...details("a"), base: "p1" });
    await flush();
    await show(store, "a", "p2");
    expect(reads).toHaveLength(2);
    expect(store.getState().details).toBeNull();
  });

  it("retain drops the entries of closed tabs", async () => {
    const { store, reads } = setup({ cache: {} });
    await show(store, "a");
    reads[0].resolve(details("a"));
    await flush();
    await show(store, "b");
    reads[1].resolve(details("b"));
    await flush();
    store.getState().retain([{ oid: "b", base: null }]);
    await show(store, "a");
    expect(reads.map((r) => r.oid)).toEqual(["a", "b", "a"]);
  });

  it("over the budget the least recently targeted entry goes first; the target stays", async () => {
    const big = { ...details("a"), message: "x".repeat(1_000_000) };
    const size = estimateBytes(big);
    expect(size).toBe(2 * (1_000_000 + "a".length + "Anna@xAnna@x".length) + ENTRY_BYTES);
    const { store, reads } = setup({ cache: { budget: size + 10_000 } });
    await show(store, "a");
    reads[0].resolve(big);
    await flush();
    await show(store, "b");
    reads[1].resolve(details("b"));
    await flush();
    await show(store, "c");
    reads[2].resolve(details("c"));
    await flush();
    await show(store, "b");
    expect(reads).toHaveLength(3);
    await show(store, "a");
    expect(reads).toHaveLength(3);
    expect(store.getState().details?.message).toHaveLength(1_000_000);
    await show(store, "c");
    await show(store, "b");
    expect(reads).toHaveLength(3);
    const bigB = { ...details("d"), message: "y".repeat(1_000_000) };
    await show(store, "d");
    reads[3].resolve(bigB);
    await flush();
    expect(reads).toHaveLength(4);
    await show(store, "b");
    await show(store, "d");
    expect(reads).toHaveLength(4);
    await show(store, "a");
    expect(reads.map((r) => r.oid)).toEqual(["a", "b", "c", "d", "a"]);
  });

  it("a miss also trims: the former target counts in the budget (batch 1 review)", async () => {
    const { store, reads } = setup({ cache: { budget: 100 } });
    await show(store, "a");
    reads[0].resolve({ ...details("a"), message: "x".repeat(1000) });
    await flush();
    await show(store, "b");
    reads[1].reject({ code: "git_failed", message: "boom" });
    await flush();
    await show(store, "a");
    expect(reads.map((r) => r.oid)).toEqual(["a", "b", "a"]);
  });

  it("a boundary or lines_unavailable result is not cached; the next show reads the complete one", async () => {
    const { store, reads } = setup({ cache: {} });
    await show(store, "a");
    reads[0].resolve({ ...details("a"), boundary: true });
    await flush();
    await show(store, "c");
    reads[1].resolve({ ...details("c"), notes: ["lines_unavailable"] });
    await flush();
    await show(store, "a");
    expect(reads.map((r) => r.oid)).toEqual(["a", "c", "a"]);
    reads[2].resolve(details("a"));
    await flush();
    expect(store.getState().details?.boundary).toBeUndefined();
    await show(store, "c");
    expect(reads.map((r) => r.oid)).toEqual(["a", "c", "a", "c"]);
    reads[3].resolve({ ...details("c"), notes: ["renames_skipped"] });
    await flush();
    await show(store, "a");
    await show(store, "c");
    expect(reads).toHaveLength(4);
  });

  it("an oversized current result goes when clear() drops the key", async () => {
    const { store, reads } = setup({ cache: { budget: 10 } });
    await show(store, "a");
    reads[0].resolve(details("a"));
    await flush();
    store.getState().clear();
    await show(store, "a");
    expect(reads.map((r) => r.oid)).toEqual(["a", "a"]);
  });

  it("empty details count too: the budget evicts them", async () => {
    expect(estimateBytes(details(""))).toBeGreaterThanOrEqual(ENTRY_BYTES);
    const { store, reads } = setup({ cache: { budget: ENTRY_BYTES + ENTRY_BYTES / 2 } });
    for (const [i, oid] of ["a", "b", "c"].entries()) {
      await show(store, oid);
      reads[i].resolve({ ...details(oid), message: "" });
      await flush();
    }
    await show(store, "b");
    expect(reads).toHaveLength(3);
    await show(store, "a");
    expect(reads.map((r) => r.oid)).toEqual(["a", "b", "c", "a"]);
  });

  it("a failed retry after a cached success does not bring the old result back", async () => {
    const { store, reads } = setup({ cache: {} });
    await show(store, "a");
    reads[0].resolve(details("a"));
    await flush();
    await show(store, "b");
    reads[1].resolve(details("b"));
    await flush();
    await show(store, "a");
    expect(reads).toHaveLength(2);
    store.getState().retry();
    await flush();
    reads[2].reject({ code: "git_failed", message: "boom" });
    await flush();
    expect(store.getState().error?.message).toBe("boom");
    await show(store, "b");
    await show(store, "a");
    expect(reads.map((r) => r.oid)).toEqual(["a", "b", "a", "a"]);
  });

  it("a late result of an older key does not enter the cache", async () => {
    const { store, reads } = setup({ cache: {} });
    await show(store, "a");
    await show(store, "b");
    reads[0].resolve(details("a"));
    reads[1].resolve(details("b"));
    await flush();
    await show(store, "a");
    expect(reads.map((r) => r.oid)).toEqual(["a", "b", "a"]);
  });

  it("a store without the cache option reads again", async () => {
    const { store, reads } = setup();
    await show(store, "a");
    reads[0].resolve(details("a"));
    await flush();
    await show(store, "b");
    await show(store, "a");
    expect(reads.map((r) => r.oid)).toEqual(["a", "b", "a"]);
  });
});

describe("range details (docs/plans/completed/multi-commit-diff.md, Task 3)", () => {
  it("the selection identity is part of the key and the cache key; the range reaches the read", async () => {
    const { commitRange } = await import("../services/range");
    const c = (n: string) => ({ oid: n.repeat(40), parents: [], author: "", time: 0, subject: n });
    const pair = commitRange([c("n"), c("o")]);
    const triple = commitRange([c("n"), c("x"), c("o")]);
    const reads: { range?: unknown; resolve: (d: CommitDetails) => void }[] = [];
    const deps: DetailsDeps = {
      getCommitDetails: (_i, _r, _oid, _base, range) =>
        new Promise((resolve) => reads.push({ range, resolve })),
      closeDetails: async () => undefined,
      nextIntent: async () => ({ epoch: 1, seq: 1 }),
      delayMs: 0,
    };
    const store = createDetailsStore("/r", deps, { cache: {} });
    const n = "n".repeat(40);
    store.getState().show(n, "b", pair);
    await flush();
    await vi.advanceTimersByTimeAsync(10);
    expect(reads[0].range).toEqual({ oldest: pair.oldest, commits: pair.commits });
    reads[0].resolve(details(n));
    await flush();
    expect(store.getState().details?.oid).toBe(n);
    store.getState().show(n, "b", triple);
    expect(store.getState().details).toBeNull();
    await vi.advanceTimersByTimeAsync(10);
    await flush();
    expect(reads).toHaveLength(2);
    store.getState().show(n, "b", pair);
    expect(store.getState().details?.oid).toBe(n);
    expect(store.getState().key?.range?.id).toBe(pair.id);
    expect(reads).toHaveLength(2);
  });
});

describe("same key after an error (Codex msg-007 item 3)", () => {
  it("reads again; the same key after a success still does nothing", async () => {
    const { store, reads } = setup();
    store.getState().show("a", null);
    await vi.advanceTimersByTimeAsync(60);
    reads[0].reject({ code: "range_invalid", message: "not one line" });
    await flush();
    expect(store.getState().error?.code).toBe("range_invalid");
    store.getState().show("a", null);
    await vi.advanceTimersByTimeAsync(60);
    expect(reads).toHaveLength(2);
    reads[1].resolve(details("a"));
    await flush();
    store.getState().show("a", null);
    await vi.advanceTimersByTimeAsync(60);
    expect(reads).toHaveLength(2);
  });
});
