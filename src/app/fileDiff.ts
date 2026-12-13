import { createStore, type StoreApi } from "zustand";
import { toAppError } from "../services/git";
import type { AppError, FileDiff, PathArg, SessionId } from "../services/types";
import { PRODUCT_NAME } from "./product";

export type FileDiffDeps = {
  getFileDiff: (
    intent: SessionId,
    root: string,
    oid: string,
    parent: string | null,
    path: PathArg,
    oldPath: PathArg | null,
    range?: boolean,
  ) => Promise<FileDiff>;
  closeFileDiff: (intent: SessionId) => Promise<void>;
  nextIntent: () => Promise<SessionId>;
  delayMs?: number;
};

export type FileDiffRequest = {
  oid: string;
  base: string | null;
  path: PathArg;
  oldPath: PathArg | null;
  // The base is a commit range base (docs/adr/005-range-comparison.md).
  range?: boolean;
};

export type FileDiffState = {
  key: string | null;
  diff: FileDiff | null;
  error: AppError | null;
  loading: boolean;
  show: (key: string, request: FileDiffRequest) => void;
  retry: () => void;
  clear: () => void;
  dispose: () => void;
};

export type FileDiffStore = StoreApi<FileDiffState>;

export const diffKey = (oid: string, base: string | null, fileKey: string) =>
  `${oid}\u0000${base ?? ""}\u0000${fileKey}`;

// A held arrow key in the files sidebar repeats every ~33 ms; only the file where it stops is read.
export const FILE_DIFF_DELAY = 50;

// Complete diffs by key, least recently shown first, under an estimated byte budget that counts
// every entry except the current key's (docs/plans/completed/backlog-cleanup.md, Design → Cache rules). The
// estimate counts the UTF-16 texts and a fixed cost per entry; it is not a measurement of the JS heap.
export const FILE_DIFF_CACHE_BUDGET = 32 * 1024 * 1024;
export const DIFF_ENTRY_BYTES = 1024;

export const estimateDiffBytes = (d: FileDiff) =>
  2 * ((d.old?.text?.length ?? 0) + (d.new?.text?.length ?? 0)) + DIFF_ENTRY_BYTES;

// A missing object (partial clone) can arrive later; only other states are cached.
const cacheable = (d: FileDiff) => d.state !== "unavailable";

// The key names the file in the tab; the old path can still change for the same key (a partial
// clone first gives an edited rename as an added file, later as a rename). A shown or cached diff
// applies only to the same request: commit, parent, path and old path (bytes when present).
const pathId = (p: PathArg | null) =>
  p === null ? "-" : p.bytes !== undefined ? `b:${p.bytes}` : `u:${p.text}`;
const requestId = (r: FileDiffRequest) =>
  `${r.oid}\u0000${r.base ?? ""}\u0000${pathId(r.path)}\u0000${pathId(r.oldPath)}`;

export type FileDiffOptions = { cacheBudget?: number };

// The diff of the selected file of the commit tab (docs/plans/completed/m5a-diff.md, Design → Diff store),
// with the rules of the M4 details store: a new generation per key, only the newest read writes,
// a key change while a read is active closes it at once, `cancelled` is silent. A cached key shows
// at once without a read.
export function createFileDiffStore(
  root: string,
  deps: FileDiffDeps,
  options: FileDiffOptions = {},
): FileDiffStore {
  const delay = deps.delayMs ?? FILE_DIFF_DELAY;
  const budget = options.cacheBudget ?? FILE_DIFF_CACHE_BUDGET;
  const cache = new Map<string, { diff: FileDiff; bytes: number; id: string }>();
  return createStore<FileDiffState>()((set, get) => {
    let alive = true;
    let generation = 0;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let active: number | null = null;
    let request: FileDiffRequest | null = null;

    const close = () => {
      void deps
        .nextIntent()
        .then((intent) => deps.closeFileDiff(intent))
        .catch(() => undefined);
    };

    const stop = () => {
      if (timer !== null) clearTimeout(timer);
      timer = null;
    };

    const trim = () => {
      const keep = get().key;
      let sum = 0;
      for (const [k, e] of cache) if (k !== keep) sum += e.bytes;
      for (const [k, e] of cache) {
        if (sum <= budget) break;
        if (k === keep) continue;
        cache.delete(k);
        sum -= e.bytes;
      }
    };

    const read = async (g: number, key: string, r: FileDiffRequest) => {
      timer = null;
      if (!alive || g !== generation) return;
      active = g;
      try {
        const intent = await deps.nextIntent();
        if (!alive || g !== generation) return;
        const diff = r.range
          ? await deps.getFileDiff(intent, root, r.oid, r.base, r.path, r.oldPath, true)
          : await deps.getFileDiff(intent, root, r.oid, r.base, r.path, r.oldPath);
        if (!alive || g !== generation) return;
        cache.delete(key);
        if (cacheable(diff)) {
          cache.set(key, { diff, bytes: estimateDiffBytes(diff), id: requestId(r) });
        }
        set({ diff, error: null, loading: false });
        trim();
      } catch (err) {
        const error = toAppError(err, `${PRODUCT_NAME} could not read the file.`);
        if (!alive || g !== generation || error.code === "cancelled") return;
        set({ error, loading: false });
      } finally {
        if (active === g) active = null;
      }
    };

    const stopActive = () => {
      if (active !== null) {
        active = null;
        close();
      }
    };

    return {
      key: null,
      diff: null,
      error: null,
      loading: false,

      show: (key, r) => {
        const id = requestId(r);
        if (!alive || (get().key === key && request !== null && requestId(request) === id)) return;
        const g = ++generation;
        stop();
        request = r;
        let hit = cache.get(key);
        if (hit && hit.id !== id) {
          cache.delete(key);
          hit = undefined;
        }
        if (hit) {
          cache.delete(key);
          cache.set(key, hit);
          set({ key, diff: hit.diff, error: null, loading: false });
        } else {
          set({ key, diff: null, error: null, loading: true });
        }
        stopActive();
        trim();
        if (!hit) timer = setTimeout(() => void read(g, key, r), delay);
      },

      retry: () => {
        const key = get().key;
        if (!alive || !request || key === null) return;
        const g = ++generation;
        stop();
        cache.delete(key);
        set({ diff: null, error: null, loading: true });
        void read(g, key, request);
      },

      clear: () => {
        if (!alive || get().key === null) return;
        generation++;
        stop();
        request = null;
        active = null;
        set({ key: null, diff: null, error: null, loading: false });
        trim();
        close();
      },

      dispose: () => {
        if (!alive) return;
        alive = false;
        generation++;
        stop();
        active = null;
        cache.clear();
        close();
      },
    };
  });
}
