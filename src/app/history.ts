import { createStore, type StoreApi } from "zustand";
import { toAppError } from "../services/git";
import { CommitList, emptyList } from "./commitList";
import { DRAWER_WIDTH } from "./preferences";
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
export { DRAWER_WIDTH } from "./preferences";
export const NOT_LOADED = "This parent is not in the loaded history. Refresh.";

// The selected commit. The `Commit` object is kept, so the drawer can show it also while its
// row is not in the loaded list (after a refresh); `index` is a hint for its row.
export type Selection = { commit: Commit; index: number };

// Adjacent rows from the anchor to the focus (`selection`), newest first
// (docs/plans/completed/multi-commit-diff.md, Design → Selection).
export type RangeSelection = { commits: Commit[]; newest: Commit; oldest: Commit };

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
  selection: Selection | null;
  // The other end of a ⇧ range; null = one commit. Its index and the focus index are exact: a
  // range lives only in one list (a new list clears it; pages only append).
  rangeAnchor: Selection | null;
  drawer: boolean;
  drawerWidth: number;
  // Collapsed folders of the drawer's files tree (keys of fileTree.ts); kept across commits.
  fileFolders: Set<string>;
  // A parent link search is loading pages; `findFailed` is its message when it ends without the row.
  finding: boolean;
  findFailed: string | null;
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
  selectAt: (index: number) => void;
  extendAt: (index: number) => void;
  extend: (delta: number) => void;
  move: (delta: number) => void;
  page: (direction: 1 | -1) => void;
  selectEdge: (edge: "first" | "last") => void;
  reportPageRows: (rows: number) => void;
  selectOid: (oid: string) => Promise<void>;
  closeDrawer: () => void;
  setDrawerWidth: (width: number) => void;
  toggleFileFolder: (key: string) => void;
  // The table reports the first row it shows (no store update): ↑ ↓ start there when the
  // selection has no loaded row.
  reportFirstVisible: (index: number) => void;
};

export type HistoryStore = StoreApi<HistoryState>;

// Saved preferences that a new history store starts with (docs/plans/completed/m6-desktop.md, Preferences).
export type HistoryPrefs = {
  collapsed: readonly string[];
  allLanes: boolean;
  drawerWidth: number;
  fileFolders: readonly string[];
};

const DEFAULT_HISTORY_PREFS: HistoryPrefs = {
  collapsed: ["tags"],
  allLanes: false,
  drawerWidth: DRAWER_WIDTH,
  fileFolders: [],
};

const noList = () => ({ list: emptyList(), count: 0, shallow: false });
const noSelection = () => ({
  selection: null,
  rangeAnchor: null,
  drawer: false,
  finding: false,
  findFailed: null,
});

const shortName = (rev: string) => rev.replace(/^refs\/(heads|remotes|tags)\//, "");

// One store per open repository (see docs/plans/completed/m2-history.md, Frontend history store).
// Every action takes the next generation; each async step writes only while the store is
// alive and its generation is still the newest. A page writes only while its session is the
// current one.
export function createHistoryStore(
  root: string,
  openedId: number,
  initialHead: Head,
  deps: HistoryDeps,
  initial: HistoryPrefs = DEFAULT_HISTORY_PREFS,
): HistoryStore {
  const pageSize = deps.pageSize ?? PAGE_SIZE;
  return createStore<HistoryState>()((set, get, api) => {
    let alive = true;
    let generation = 0;
    let inFlight: { session: HistorySession; page: Promise<void> } | null = null;
    // Each selection change, branch change, refresh, retry and dispose ends a parent search:
    // `searchGen` changes and every pending store-change wait settles at once.
    let searchGen = 0;
    const wakeups = new Set<() => void>();
    const stopSearch = () => {
      searchGen++;
      for (const wake of [...wakeups]) wake();
    };
    let firstVisible = 0;
    let pageRows = 1;

    // Settles with `work`, or at once when the search stops.
    const untilStop = (work: Promise<void>, still: () => boolean) =>
      new Promise<void>((resolve) => {
        if (!still()) return resolve();
        const finish = () => {
          wakeups.delete(finish);
          resolve();
        };
        wakeups.add(finish);
        void work.then(finish, finish);
      });

    // Settles on the next change of the list's session, size, end or error, or when the search
    // stops; the listener is removed in both cases.
    const nextChange = (still: () => boolean) =>
      new Promise<void>((resolve) => {
        if (!still()) return resolve();
        const s0 = get();
        let unsubscribe = () => {};
        const finish = () => {
          unsubscribe();
          wakeups.delete(finish);
          resolve();
        };
        wakeups.add(finish);
        unsubscribe = api.subscribe((s) => {
          if (
            s.session !== s0.session ||
            s.commitsSession !== s0.commitsSession ||
            s.count !== s0.count ||
            s.done !== s0.done ||
            s.error !== s0.error
          ) {
            finish();
          }
        });
      });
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
    // A new action ends the refs load of the action it replaces, and a parent search.
    const begin = () => {
      const g = ++generation;
      stopSearch();
      set({ loadingRefs: false, finding: false });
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

    // A call while a page of the same session loads gets that page's promise, so a caller can
    // wait for the real page; it never sends a second request.
    const fetchPage = (session: HistorySession, cursor: number): Promise<void> => {
      if (inFlight?.session === session) return inFlight.page;
      if (!live(session)) return Promise.resolve();
      const page = requestPage(session, cursor);
      inFlight = { session, page };
      return page;
    };

    const requestPage = async (session: HistorySession, cursor: number) => {
      if (cursor > 0) set({ loadingMore: true });
      let page: CommitPage;
      const done = () => {
        if (inFlight?.session === session) inFlight = null;
      };
      try {
        page = await deps.getCommits(session.session, cursor, pageSize);
      } catch (err) {
        done();
        // A stale request (old or retired session, disposed store) stays silent, also when it expired.
        if (!live(session)) return;
        set({ error: toAppError(err), loadingCommits: false, loadingMore: false });
        return;
      }
      done();
      if (!live(session)) return;
      set((s) => {
        let list = s.list;
        let rangeAnchor = s.rangeAnchor;
        if (s.commitsSession === session) list.append(page.commits);
        else {
          list = CommitList.of(page.commits);
          rangeAnchor = null;
        }
        return {
          list,
          rangeAnchor,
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
      collapsed: new Set(initial.collapsed),
      allLanes: initial.allLanes,
      ...noSelection(),
      drawerWidth: initial.drawerWidth,
      fileFolders: new Set(initial.fileFolders),

      load: async () => {
        const g = begin();
        const refs = await loadRefs(g);
        if (!refs) return;
        await openDefault(g, get().head, false);
      },

      select: async (rev) => {
        if (rev === get().selected && !get().error && get().session) return;
        const g = begin();
        set({ notice: null, ...noSelection() });
        await open(g, rev, false);
      },

      loadMore: async () => {
        const { session, commitsSession, done, error } = get();
        if (!session || session !== commitsSession || done || error || !live(session)) return;
        await fetchPage(session, get().count);
      },

      retry: async () => {
        const g = begin();
        set({ rangeAnchor: null });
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
        if (lost) {
          set({ notice: `The branch ${shortName(selected)} no longer exists.`, ...noSelection() });
        }
        await openDefault(g, info.head, false);
      },

      dispose: () => {
        if (!alive) return;
        generation++;
        alive = false;
        stopSearch();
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

      selectAt: (index) => {
        const commit = get().list.commitAt(index);
        if (!commit) return;
        stopSearch();
        set({
          selection: { commit, index },
          rangeAnchor: null,
          drawer: true,
          finding: false,
          findFailed: null,
        });
      },

      // ⇧-click: the current selection becomes the anchor (no selection, or its commit not in the
      // list: a plain click).
      extendAt: (index) => {
        const commit = get().list.commitAt(index);
        const { list, selection, rangeAnchor } = get();
        if (!commit) return;
        // A new range starts at the selection's row in this list: after a refresh the saved index
        // can be stale, and a commit that is no longer in the list cannot be an anchor.
        const at = rangeAnchor
          ? rangeAnchor.index
          : selection
            ? list.indexOf(selection.commit.oid, selection.index)
            : -1;
        if (!selection || at < 0) return get().selectAt(index);
        stopSearch();
        const anchor = rangeAnchor ?? { commit: selection.commit, index: at };
        set({
          selection: { commit, index },
          rangeAnchor: anchor.index === index ? null : anchor,
          drawer: true,
          finding: false,
          findFailed: null,
        });
      },

      // ⇧↑ ⇧↓: like `move`, but the anchor stays.
      extend: (delta) => {
        const { list, count, selection, rangeAnchor, move, extendAt } = get();
        if (count === 0) return;
        const row = selection
          ? rangeAnchor
            ? selection.index
            : list.indexOf(selection.commit.oid, selection.index)
          : -1;
        if (row < 0) return move(delta);
        extendAt(Math.max(0, Math.min(count - 1, row + delta)));
      },

      move: (delta) => {
        const { list, count, selection, selectAt } = get();
        if (count === 0) return;
        const row = selection ? list.indexOf(selection.commit.oid, selection.index) : -1;
        const next = row < 0 ? firstVisible : row + delta;
        selectAt(Math.max(0, Math.min(count - 1, next)));
      },

      // Page Up / Page Down move the selection by one page of the table (docs/plans/completed/m5b-tabs.md).
      page: (direction) => get().move(direction * pageRows),

      // Home / End: the first or the last loaded row.
      selectEdge: (edge) => {
        const { count, selectAt } = get();
        if (count > 0) selectAt(edge === "first" ? 0 : count - 1);
      },

      selectOid: async (oid) => {
        stopSearch();
        const mine = searchGen;
        const g = generation;
        const still = () => alive && mine === searchGen && g === generation;
        const found = () => {
          const index = get().list.indexOf(oid);
          if (index < 0) return false;
          get().selectAt(index);
          return true;
        };
        set({ findFailed: null });
        if (found()) return;
        set({ finding: true });
        while (still()) {
          if (found()) return;
          const s = get();
          const published = s.session !== null && s.session === s.commitsSession && live(s.session);
          const ended = (published && s.done) || (s.session === null && !s.loadingCommits);
          if (s.error || ended) {
            set({ finding: false, findFailed: NOT_LOADED });
            return;
          }
          if (published) {
            const before = s.count;
            await untilStop(get().loadMore(), still);
            const after = get();
            if (after.count !== before || after.error || after.done) continue;
          }
          // No page came (a refresh or retry waits for its session or its first page).
          await nextChange(still);
        }
      },

      // A closed drawer also ends a parent search, so the search can neither load more pages
      // nor open the drawer again.
      closeDrawer: () => {
        stopSearch();
        set({ drawer: false, rangeAnchor: null, finding: false, findFailed: null });
      },

      setDrawerWidth: (drawerWidth) => set({ drawerWidth }),

      toggleFileFolder: (key) =>
        set((s) => {
          const fileFolders = new Set(s.fileFolders);
          if (fileFolders.has(key)) fileFolders.delete(key);
          else fileFolders.add(key);
          return { fileFolders };
        }),

      reportFirstVisible: (index) => {
        firstVisible = index;
      },

      reportPageRows: (rows) => {
        pageRows = Math.max(1, rows);
      },
    };
  });
}

const rangeMemo = new WeakMap<CommitList, { lo: number; hi: number; value: RangeSelection }>();

// The selected range, or null for one commit. The same object while list and ends stay.
export function selectedRange(
  s: Pick<HistoryState, "list" | "selection" | "rangeAnchor">,
): RangeSelection | null {
  const a = s.rangeAnchor;
  const f = s.selection;
  if (!a || !f || a.index === f.index) return null;
  const lo = Math.min(a.index, f.index);
  const hi = Math.max(a.index, f.index);
  const cached = rangeMemo.get(s.list);
  if (cached && cached.lo === lo && cached.hi === hi) return cached.value;
  const commits: Commit[] = [];
  for (let i = lo; i <= hi; i++) {
    const c = s.list.commitAt(i);
    if (!c) return null;
    commits.push(c);
  }
  const value = { commits, newest: commits[0], oldest: commits[commits.length - 1] };
  rangeMemo.set(s.list, { lo, hi, value });
  return value;
}

// Row bounds of the range for the table (-1 when there is no range).
export const rangeLow = (s: Pick<HistoryState, "selection" | "rangeAnchor">) =>
  s.rangeAnchor && s.selection ? Math.min(s.rangeAnchor.index, s.selection.index) : -1;
export const rangeHigh = (s: Pick<HistoryState, "selection" | "rangeAnchor">) =>
  s.rangeAnchor && s.selection ? Math.max(s.rangeAnchor.index, s.selection.index) : -1;
