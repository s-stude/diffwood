import { createStore, type StoreApi } from "zustand";
import { toAppError } from "../services/git";
import type {
  AppError,
  Commit,
  CommitPage,
  Head,
  HistorySession,
  Ref,
  RepositoryInfo,
  SessionId,
} from "../services/types";

export type HistoryDeps = {
  getBranches: (root: string) => Promise<Ref[]>;
  getRepositoryInfo: (root: string) => Promise<RepositoryInfo>;
  startHistory: (intent: SessionId, root: string, rev: string) => Promise<HistorySession>;
  getCommits: (session: SessionId, cursor: number, limit: number) => Promise<CommitPage>;
  closeHistory: (intent: SessionId) => Promise<void>;
  nextIntent: () => Promise<SessionId>;
  setRepositoryInfo: (info: RepositoryInfo, openedId: number) => void;
  pageSize?: number;
};

export const HEAD_REV = "HEAD";
export const PAGE_SIZE = 500;

export type HistoryState = {
  root: string;
  openedId: number;
  refs: Ref[];
  head: Head;
  loadingRefs: boolean;
  refsError: AppError | null;
  // Full ref name or "HEAD"; null before the first load.
  selected: string | null;
  session: HistorySession | null;
  commits: Commit[];
  // The session the commits belong to. During a refresh the old list stays until the new
  // session's first page replaces it.
  commitsSession: HistorySession | null;
  done: boolean;
  loadingCommits: boolean;
  loadingMore: boolean;
  error: AppError | null;
  emptyText: string | null;
  notice: string | null;
  query: string;
  collapsed: Set<string>;
  load: () => Promise<void>;
  select: (rev: string) => Promise<void>;
  loadMore: () => Promise<void>;
  retry: () => Promise<void>;
  refresh: () => Promise<void>;
  dispose: () => void;
  setQuery: (query: string) => void;
  toggle: (key: string) => void;
  dismissNotice: () => void;
};

export type HistoryStore = StoreApi<HistoryState>;

const shortName = (rev: string) => rev.replace(/^refs\/(heads|remotes|tags)\//, "");

// One store per open repository (see docs/plans/m2-history.md, Frontend history store).
// Every action takes the next generation; each async step writes only while the store is
// alive and its generation is still the newest. A page writes only while its session is the
// current one.
export function createHistoryStore(
  root: string,
  openedId: number,
  initialHead: Head,
  deps: HistoryDeps,
): HistoryStore {
  const pageSize = deps.pageSize ?? PAGE_SIZE;
  return createStore<HistoryState>()((set, get) => {
    let alive = true;
    let generation = 0;
    let inFlight: HistorySession | null = null;
    const current = (g: number) => alive && g === generation;

    const closeOlder = async (g: number) => {
      const intent = await deps.nextIntent();
      if (!current(g)) return;
      await deps.closeHistory(intent).catch(() => undefined);
    };

    const fetchPage = async (session: HistorySession, cursor: number) => {
      if (inFlight === session) return;
      inFlight = session;
      if (cursor > 0) set({ loadingMore: true });
      let page: CommitPage;
      try {
        page = await deps.getCommits(session.session, cursor, pageSize);
      } catch (err) {
        if (inFlight === session) inFlight = null;
        // A stale request (old session, disposed store) stays silent, also when it expired.
        if (!alive || get().session !== session) return;
        set({ error: toAppError(err), loadingCommits: false, loadingMore: false });
        return;
      }
      if (inFlight === session) inFlight = null;
      if (!alive || get().session !== session) return;
      set((s) => ({
        commits: s.commitsSession === session ? [...s.commits, ...page.commits] : page.commits,
        commitsSession: session,
        done: page.done,
        loadingCommits: false,
        loadingMore: false,
      }));
    };

    // `keep`: the old list stays visible until the new session's first page arrives.
    const open = async (g: number, rev: string, keep: boolean) => {
      set({
        selected: rev,
        error: null,
        emptyText: null,
        loadingCommits: true,
        loadingMore: false,
        ...(keep ? {} : { commits: [], commitsSession: null, session: null, done: false }),
      });
      const intent = await deps.nextIntent();
      if (!current(g)) return;
      let session: HistorySession;
      try {
        session = await deps.startHistory(intent, root, rev);
      } catch (err) {
        if (!current(g)) return;
        set({
          error: toAppError(err),
          loadingCommits: false,
          commits: [],
          commitsSession: null,
          session: null,
        });
        return;
      }
      if (!current(g)) return;
      // With `keep`, `done` and the list change only with the new first page.
      set({ session });
      await fetchPage(session, 0);
    };

    const openDefault = async (g: number, head: Head, keep: boolean) => {
      if (head.kind === "detached") return open(g, HEAD_REV, keep);
      const rev = `refs/heads/${head.name}`;
      if (!head.unborn) return open(g, rev, keep);
      set({
        selected: rev,
        session: null,
        commits: [],
        commitsSession: null,
        done: true,
        loadingCommits: false,
        error: null,
        emptyText: `No commits yet on ${head.name}`,
      });
      await closeOlder(g);
    };

    const loadRefs = async (g: number): Promise<Ref[] | null> => {
      set({ loadingRefs: true, refsError: null });
      try {
        const refs = await deps.getBranches(root);
        if (!current(g)) return null;
        set({ refs, loadingRefs: false });
        return refs;
      } catch (err) {
        if (!current(g)) return null;
        set({ refsError: toAppError(err), loadingRefs: false });
        return null;
      }
    };

    return {
      root,
      openedId,
      refs: [],
      head: initialHead,
      loadingRefs: false,
      refsError: null,
      selected: null,
      session: null,
      commits: [],
      commitsSession: null,
      done: false,
      loadingCommits: false,
      loadingMore: false,
      error: null,
      emptyText: null,
      notice: null,
      query: "",
      collapsed: new Set(["tags"]),

      load: async () => {
        const g = ++generation;
        const refs = await loadRefs(g);
        if (!refs) return;
        await openDefault(g, get().head, false);
      },

      select: async (rev) => {
        if (rev === get().selected && !get().error && get().session) return;
        const g = ++generation;
        set({ notice: null });
        await open(g, rev, false);
      },

      loadMore: async () => {
        const { session, commitsSession, done, error } = get();
        if (!alive || !session || session !== commitsSession || done || error) return;
        await fetchPage(session, get().commits.length);
      },

      retry: async () => {
        const g = ++generation;
        if (get().refsError || get().selected === null) {
          const refs = await loadRefs(g);
          if (!refs) return;
          await openDefault(g, get().head, false);
          return;
        }
        await open(g, get().selected as string, false);
      },

      refresh: async () => {
        const g = ++generation;
        let info: RepositoryInfo;
        set({ loadingRefs: true, notice: null });
        try {
          info = await deps.getRepositoryInfo(root);
        } catch (err) {
          if (!current(g)) return;
          set({ refsError: toAppError(err), loadingRefs: false });
          return;
        }
        if (!current(g)) return;
        deps.setRepositoryInfo(info, openedId);
        set({ head: info.head });
        const refs = await loadRefs(g);
        if (!refs) return;
        const selected = get().selected;
        const exists =
          selected === HEAD_REV
            ? !(info.head.kind === "branch" && info.head.unborn)
            : refs.some((r) => r.full === selected && r.target !== null);
        if (selected && exists) {
          await open(g, selected, true);
          return;
        }
        const wasUnbornHead =
          info.head.kind === "branch" && selected === `refs/heads/${info.head.name}`;
        const lost = selected !== null && get().emptyText === null && !wasUnbornHead;
        if (lost) set({ notice: `The branch ${shortName(selected)} no longer exists.` });
        await openDefault(g, info.head, false);
      },

      dispose: () => {
        if (!alive) return;
        generation++;
        alive = false;
        void deps
          .nextIntent()
          .then((intent) => deps.closeHistory(intent))
          .catch(() => undefined);
      },

      setQuery: (query) => set({ query }),

      toggle: (key) =>
        set((s) => {
          const collapsed = new Set(s.collapsed);
          if (collapsed.has(key)) collapsed.delete(key);
          else collapsed.add(key);
          return { collapsed };
        }),

      dismissNotice: () => set({ notice: null }),
    };
  });
}
