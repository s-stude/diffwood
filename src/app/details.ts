import { createStore, type StoreApi } from "zustand";
import { toAppError } from "../services/git";
import type { AppError, CommitDetails, SessionId } from "../services/types";

export type DetailsDeps = {
  getCommitDetails: (
    intent: SessionId,
    root: string,
    oid: string,
    parent: string | null,
  ) => Promise<CommitDetails>;
  closeDetails: (intent: SessionId) => Promise<void>;
  nextIntent: () => Promise<SessionId>;
  delayMs?: number;
};

export type DetailsKey = { oid: string; base: string | null };

export type DetailsState = {
  key: DetailsKey | null;
  details: CommitDetails | null;
  error: AppError | null;
  loading: boolean;
  show: (oid: string, base: string | null) => void;
  retry: () => void;
  clear: () => void;
  dispose: () => void;
};

export type DetailsStore = StoreApi<DetailsState>;

// A held arrow key repeats every ~33 ms; only the commit where the key stops is read.
export const DETAILS_DELAY = 50;

const sameKey = (a: DetailsKey | null, b: DetailsKey) =>
  a !== null && a.oid === b.oid && a.base === b.base;

// The details of the selected commit (docs/plans/m4-details.md, Design → Details store). Each
// key change takes a new generation; only the newest read writes. A key change while a read is
// active (sent, no answer yet) closes it at once, so the old Git process stops.
export function createDetailsStore(root: string, deps: DetailsDeps): DetailsStore {
  const delay = deps.delayMs ?? DETAILS_DELAY;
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

    const read = async (g: number, key: DetailsKey) => {
      timer = null;
      if (!alive || g !== generation) return;
      active = g;
      try {
        const intent = await deps.nextIntent();
        if (!alive || g !== generation) return;
        const details = await deps.getCommitDetails(intent, root, key.oid, key.base);
        if (!alive || g !== generation) return;
        set({ details, error: null, loading: false });
      } catch (err) {
        const error = toAppError(err, "GitView could not read the commit.");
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

      show: (oid, base) => {
        const key = { oid, base };
        if (!alive || sameKey(get().key, key)) return;
        const g = ++generation;
        stop();
        set({ key, details: null, error: null, loading: true });
        if (active !== null) {
          active = null;
          close();
        }
        timer = setTimeout(() => void read(g, key), delay);
      },

      retry: () => {
        const key = get().key;
        if (!alive || !key) return;
        const g = ++generation;
        stop();
        set({ details: null, error: null, loading: true });
        void read(g, key);
      },

      clear: () => {
        if (!alive) return;
        generation++;
        stop();
        active = null;
        set({ key: null, details: null, error: null, loading: false });
        close();
      },

      dispose: () => {
        if (!alive) return;
        alive = false;
        generation++;
        stop();
        close();
      },
    };
  });
}
