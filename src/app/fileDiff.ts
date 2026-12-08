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

// The diff of the selected file of the commit tab (docs/plans/completed/m5a-diff.md, Design → Diff store),
// with the rules of the M4 details store: a new generation per key, only the newest read writes,
// a key change while a read is active closes it at once, `cancelled` is silent.
export function createFileDiffStore(root: string, deps: FileDiffDeps): FileDiffStore {
  const delay = deps.delayMs ?? FILE_DIFF_DELAY;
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

    const read = async (g: number, r: FileDiffRequest) => {
      timer = null;
      if (!alive || g !== generation) return;
      active = g;
      try {
        const intent = await deps.nextIntent();
        if (!alive || g !== generation) return;
        const diff = await deps.getFileDiff(intent, root, r.oid, r.base, r.path, r.oldPath);
        if (!alive || g !== generation) return;
        set({ diff, error: null, loading: false });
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
        if (!alive || get().key === key) return;
        const g = ++generation;
        stop();
        request = r;
        set({ key, diff: null, error: null, loading: true });
        stopActive();
        timer = setTimeout(() => void read(g, r), delay);
      },

      retry: () => {
        if (!alive || !request || get().key === null) return;
        const g = ++generation;
        stop();
        set({ diff: null, error: null, loading: true });
        void read(g, request);
      },

      clear: () => {
        if (!alive || get().key === null) return;
        generation++;
        stop();
        request = null;
        active = null;
        set({ key: null, diff: null, error: null, loading: false });
        close();
      },

      dispose: () => {
        if (!alive) return;
        alive = false;
        generation++;
        stop();
        active = null;
        close();
      },
    };
  });
}
