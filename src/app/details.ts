import { createStore, type StoreApi } from "zustand";
import { toAppError } from "../services/git";
import { rangeArg, type CommitRange } from "../services/range";
import type { AppError, CommitDetails, RangeArg, SessionId } from "../services/types";
import { PRODUCT_NAME } from "./product";

export type DetailsDeps = {
  getCommitDetails: (
    intent: SessionId,
    root: string,
    oid: string,
    parent: string | null,
    range?: RangeArg,
  ) => Promise<CommitDetails>;
  closeDetails: (intent: SessionId) => Promise<void>;
  nextIntent: () => Promise<SessionId>;
  delayMs?: number;
};

// `range`: a commit range (oid = newest); its `id` is part of the key.
export type DetailsKey = { oid: string; base: string | null; range?: CommitRange | null };

export type DetailsState = {
  key: DetailsKey | null;
  details: CommitDetails | null;
  error: AppError | null;
  loading: boolean;
  show: (oid: string, base: string | null, range?: CommitRange | null) => void;
  retain: (keys: DetailsKey[]) => void;
  retry: () => void;
  clear: () => void;
  dispose: () => void;
};

export type DetailsStore = StoreApi<DetailsState>;

// A held arrow key repeats every ~33 ms; only the commit where the key stops is read.
export const DETAILS_DELAY = 50;

export const sameKey = (a: DetailsKey | null, b: DetailsKey) =>
  a !== null &&
  a.oid === b.oid &&
  a.base === b.base &&
  (a.range?.id ?? null) === (b.range?.id ?? null);

const cacheKey = (k: DetailsKey) => `${k.oid}\u0000${k.base ?? ""}\u0000${k.range?.id ?? ""}`;

// The commit tab cache (docs/plans/completed/m5b-tabs.md, Design → Requests): results of open tabs, kept
// under an estimated byte budget. The drawer cache (docs/plans/completed/backlog-cleanup.md, Design → Cache
// rules) has only its budget. The budget counts every entry except the current key's. The estimate
// counts UTF-16 strings, an object overhead per file and a fixed cost per entry; it is not a
// measurement of the JS heap.
export const DETAILS_CACHE_BUDGET = 32 * 1024 * 1024;
export const DRAWER_CACHE_BUDGET = 8 * 1024 * 1024;
export const ENTRY_BYTES = 1024;

const len = (s: string | undefined | null) => s?.length ?? 0;

export function estimateBytes(d: CommitDetails): number {
  let chars = len(d.message) + len(d.oid) + len(d.base);
  chars +=
    len(d.author.name) + len(d.author.email) + len(d.committer.name) + len(d.committer.email);
  for (const p of d.parents) chars += p.length;
  for (const f of d.files) {
    chars += f.path.length + len(f.oldPath) + len(f.pathBytes) + len(f.oldPathBytes);
  }
  return 2 * chars + 200 * d.files.length + ENTRY_BYTES;
}

// A shallow boundary or a partial clone gives details that can change when objects arrive; only
// complete details are cached.
export const isComplete = (d: CommitDetails) =>
  d.boundary !== true && !d.notes.includes("lines_unavailable");

export type DetailsOptions = { cache?: { budget?: number } };

// The details of the selected commit (docs/plans/completed/m4-details.md, Design → Details store). Each
// key change takes a new generation; only the newest read writes. A key change while a read is
// active (sent, no answer yet) closes it at once, so the old Git process stops.
export function createDetailsStore(
  root: string,
  deps: DetailsDeps,
  options: DetailsOptions = {},
): DetailsStore {
  const delay = deps.delayMs ?? DETAILS_DELAY;
  const budget = options.cache ? (options.cache.budget ?? DETAILS_CACHE_BUDGET) : null;
  // Least recently targeted first (Map keeps insertion order; a hit moves the entry to the end).
  const cache = new Map<string, { details: CommitDetails; bytes: number }>();
  return createStore<DetailsState>()((set, get) => {
    let alive = true;
    let generation = 0;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let active: number | null = null;

    const close = () => {
      void deps
        .nextIntent()
        .then((intent) => deps.closeDetails(intent))
        .catch(() => undefined);
    };

    const stop = () => {
      if (timer !== null) clearTimeout(timer);
      timer = null;
    };

    const trim = () => {
      if (budget === null) return;
      const target = get().key;
      const keep = target ? cacheKey(target) : null;
      let sum = 0;
      for (const [k, e] of cache) if (k !== keep) sum += e.bytes;
      for (const [k, e] of cache) {
        if (sum <= budget) break;
        if (k === keep) continue;
        cache.delete(k);
        sum -= e.bytes;
      }
    };

    const remember = (key: DetailsKey, details: CommitDetails) => {
      if (budget === null) return;
      const k = cacheKey(key);
      cache.delete(k);
      if (isComplete(details)) cache.set(k, { details, bytes: estimateBytes(details) });
      trim();
    };

    const read = async (g: number, key: DetailsKey) => {
      timer = null;
      if (!alive || g !== generation) return;
      active = g;
      try {
        const intent = await deps.nextIntent();
        if (!alive || g !== generation) return;
        const details = key.range
          ? await deps.getCommitDetails(intent, root, key.oid, key.base, rangeArg(key.range))
          : await deps.getCommitDetails(intent, root, key.oid, key.base);
        if (!alive || g !== generation) return;
        remember(key, details);
        set({ details, error: null, loading: false });
      } catch (err) {
        const error = toAppError(err, `${PRODUCT_NAME} could not read the commit.`);
        if (!alive || g !== generation || error.code === "cancelled") return;
        set({ error, loading: false });
      } finally {
        if (active === g) active = null;
      }
    };

    return {
      key: null,
      details: null,
      error: null,
      loading: false,

      show: (oid, base, range = null) => {
        const key: DetailsKey = range ? { oid, base, range } : { oid, base };
        // The same key again reads again only after an error (a refused range can become valid
        // after a deepen, with the same key).
        if (!alive || (sameKey(get().key, key) && !get().error)) return;
        const g = ++generation;
        stop();
        if (active !== null) {
          active = null;
          close();
        }
        const hit = budget === null ? undefined : cache.get(cacheKey(key));
        if (hit) {
          cache.delete(cacheKey(key));
          cache.set(cacheKey(key), hit);
          set({ key, details: hit.details, error: null, loading: false });
          trim();
          return;
        }
        set({ key, details: null, error: null, loading: true });
        trim();
        timer = setTimeout(() => void read(g, key), delay);
      },

      retain: (keys) => {
        const live = new Set(keys.map(cacheKey));
        for (const k of [...cache.keys()]) if (!live.has(k)) cache.delete(k);
      },

      retry: () => {
        const key = get().key;
        if (!alive || !key) return;
        const g = ++generation;
        stop();
        cache.delete(cacheKey(key));
        set({ details: null, error: null, loading: true });
        void read(g, key);
      },

      clear: () => {
        if (!alive) return;
        generation++;
        stop();
        active = null;
        set({ key: null, details: null, error: null, loading: false });
        trim();
        close();
      },

      dispose: () => {
        if (!alive) return;
        alive = false;
        generation++;
        stop();
        cache.clear();
        close();
      },
    };
  });
}
