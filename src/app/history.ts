import { createStore, type StoreApi } from "zustand";
import { toAppError } from "../services/git";
import { CommitList, emptyList } from "./commitList";
import type {
  AppError,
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
  // The commits and graph rows of `commitsSession`. A page of the same session appends to the
  // list in place and `count` changes with it; another session gets a new list. During a
  // refresh the old list stays until the new session's first page replaces it.
  list: CommitList;
  count: number;
  // A shallow boundary commit is in the list.
  shallow: boolean;
  commitsSession: HistorySession | null;
  done: boolean;
  loadingCommits: boolean;
  loadingMore: boolean;
  error: AppError | null;
  emptyText: string | null;
  notice: string | null;
  query: string;
  collapsed: Set<string>;
  // Graph column shows every lane (horizontal scroll) instead of the cut; per repository.
  allLanes: boolean;
  load: () => Promise<void>;
  select: (rev: string) => Promise<void>;
  loadMore: () => Promise<void>;
  retry: () => Promise<void>;
  refresh: () => Promise<void>;
  dispose: () => void;
  setQuery: (query: string) => void;
  toggle: (key: string) => void;
  dismissNotice: () => void;
  toggleAllLanes: () => void;
};

export type HistoryStore = StoreApi<HistoryState>;

const noList = () => ({ list: emptyList(), count: 0, shallow: false });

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
    // Sessions that a newer intent cancels in the backend: their pages are dropped silently
    // and no new page is asked for, also while their list stays visible during a refresh.
    const retired = new WeakSet<HistorySession>();
    const current = (g: number) => alive && g === generation;
    const live = (session: HistorySession) =>
      alive && get().session === session && !retired.has(session);
    const retireCurrent = () => {
      const session = get().session;
      if (session) retired.add(session);
    };
    // A new action ends the refs load of the action it replaces.
    const begin = () => {
      const g = ++generation;
      set({ loadingRefs: false });
      return g;
    };

    const closeOlder = async (g: number) => {
      retireCurrent();
      let intent: SessionId;
      try {
        intent = await deps.nextIntent();
      } catch {
        return;
      }
      if (!current(g)) return;
      await deps.closeHistory(intent).catch(() => undefined);
    };

    const fetchPage = async (session: HistorySession, cursor: number) => {
      if (inFlight === session || !live(session)) return;
      inFlight = session;
      if (cursor > 0) set({ loadingMore: true });
      let page: CommitPage;
      try {
        page = await deps.getCommits(session.session, cursor, pageSize);
      } catch (err) {
        if (inFlight === session) inFlight = null;
        // A stale request (old or retired session, disposed store) stays silent, also when it expired.
        if (!live(session)) return;
        set({ error: toAppError(err), loadingCommits: false, loadingMore: false });
        return;
      }
      if (inFlight === session) inFlight = null;
      if (!live(session)) return;
      set((s) => {
        let list = s.list;
        if (s.commitsSession === session) list.append(page.commits);
        else list = CommitList.of(page.commits);
        return {
          list,
          count: list.count,
          shallow: list.shallow,
          commitsSession: session,
          done: page.done,
          loadingCommits: false,
          loadingMore: false,
        };
      });
    };

    // `keep`: the old list stays visible until the new session's first page arrives.
    const open = async (g: number, rev: string, keep: boolean) => {
      set({
        selected: rev,
        error: null,
        emptyText: null,
        loadingCommits: true,
        loadingMore: false,
        ...(keep ? {} : { ...noList(), commitsSession: null, session: null, done: false }),
      });
      retireCurrent();
      let session: HistorySession;
      try {
        const intent = await deps.nextIntent();
        if (!current(g)) return;
        session = await deps.startHistory(intent, root, rev);
      } catch (err) {
        if (!current(g)) return;
        set({
          error: toAppError(err),
          loadingCommits: false,
          ...noList(),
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
        ...noList(),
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
      ...noList(),
      commitsSession: null,
      done: false,
      loadingCommits: false,
      loadingMore: false,
      error: null,
      emptyText: null,
      notice: null,
      query: "",
      collapsed: new Set(["tags"]),
      allLanes: false,

      load: async () => {
        const g = begin();
        const refs = await loadRefs(g);
        if (!refs) return;
        await openDefault(g, get().head, false);
      },

      select: async (rev) => {
        if (rev === get().selected && !get().error && get().session) return;
        const g = begin();
        set({ notice: null });
        await open(g, rev, false);
      },

      loadMore: async () => {
        const { session, commitsSession, done, error } = get();
        if (!session || session !== commitsSession || done || error || !live(session)) return;
        await fetchPage(session, get().count);
      },

      retry: async () => {
        const g = begin();
        if (get().refsError || get().selected === null) {
          const refs = await loadRefs(g);
          if (!refs) return;
          await openDefault(g, get().head, false);
          return;
        }
        await open(g, get().selected as string, false);
      },

      refresh: async () => {
        const g = begin();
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

      toggleAllLanes: () => set((s) => ({ allLanes: !s.allLanes })),
    };
  });
}
