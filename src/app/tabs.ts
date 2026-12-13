import { createStore, type StoreApi } from "zustand";
import { comparisonBase } from "../services/compare";
import type { CommitRange } from "../services/range";
import type { Commit } from "../services/types";
import type { DiffMode } from "./preferences";

export type { DiffMode };

// History plus up to MAX_TABS commit tabs (docs/plans/completed/m5b-tabs.md, Design → Tab model). A commit
// tab id is the full OID; the store is per repository open, so the repository is part of the id.
export type TabId = "history" | string;

export type SavedView = { key: string; state: unknown; change: number | null };

// A range tab (docs/plans/completed/multi-commit-diff.md, Design → Tabs): `commit` is the newest selected
// commit, `range.oldest` the oldest one; its base is the first parent of the oldest.
export type TabRange = CommitRange & { oldestCommit: Commit };

export type CommitTab = {
  commit: Commit;
  range: TabRange | null;
  parent: number;
  fileKey: string | null;
  filter: string;
  collapsed: ReadonlySet<string>;
  view: SavedView | null;
};

export type OpenOptions = { fileKey?: string; parent?: number; range?: TabRange };

// The internal tab id; never shown as a Git expression.
export const tabIdOf = (commit: Commit, range?: TabRange | null) =>
  range ? `range:${range.oldest}..${commit.oid}:${range.id}` : commit.oid;

export const tabId = (tab: CommitTab) => tabIdOf(tab.commit, tab.range);

export const tabBase = (tab: CommitTab): string | null =>
  tab.range
    ? comparisonBase(tab.range.oldestCommit.parents)
    : comparisonBase(tab.commit.parents, tab.parent);

export type TabsState = {
  active: TabId;
  retained: string | null;
  order: string[];
  tabs: ReadonlyMap<string, CommitTab>;
  notice: string | null;
  diffMode: DiffMode;
  diffWrap: boolean;
  open: (commit: Commit, opts?: OpenOptions) => void;
  close: (id?: string) => void;
  activate: (id: TabId) => void;
  activateIndex: (n: number) => boolean;
  selectFile: (key: string | null, id?: string) => void;
  setParent: (parent: number) => void;
  saveView: (id: string, view: SavedView) => void;
  setFilter: (filter: string) => void;
  toggleFolder: (key: string) => void;
  setDiffMode: (mode: DiffMode) => void;
  setDiffWrap: (wrap: boolean) => void;
  dismissNotice: () => void;
};

export type TabsStore = StoreApi<TabsState>;

export const MAX_TABS = 20;
export const TAB_LIMIT_NOTICE = `${MAX_TABS} tabs are open. Close a tab to open another.`;

export function activeTab(s: Pick<TabsState, "active" | "tabs">): CommitTab | null {
  return s.active === "history" ? null : (s.tabs.get(s.active) ?? null);
}

// The reader target (Design → Requests): the active commit tab, or while History is active the
// commit tab that was active last, while it is still open.
export function targetTab(s: Pick<TabsState, "active" | "retained" | "tabs">): CommitTab | null {
  const id = s.active === "history" ? s.retained : s.active;
  return id === null ? null : (s.tabs.get(id) ?? null);
}

// The saved preferences (docs/plans/completed/m6-desktop.md, Preferences): the diff mode and the word
// wrap are app-wide; a new
// tab starts with a copy of the repository's `commitFolders`, and each folder toggle is written
// through to it.
export type TabsOptions = {
  diffMode?: DiffMode;
  diffWrap?: boolean;
  commitFolders?: () => readonly string[];
  onDiffMode?: (mode: DiffMode) => void;
  onDiffWrap?: (wrap: boolean) => void;
  onFolderToggle?: (key: string, collapsed: boolean) => void;
};

export function createTabsStore(options: TabsOptions = {}): TabsStore {
  return createStore<TabsState>()((set, get) => {
    const patch = (id: string, p: Partial<CommitTab>) => {
      const tab = get().tabs.get(id);
      if (!tab) return;
      const tabs = new Map(get().tabs);
      tabs.set(id, { ...tab, ...p });
      set({ tabs });
    };
    const patchActive = (p: Partial<CommitTab>) => {
      const id = get().active;
      if (id !== "history") patch(id, p);
    };
    return {
      active: "history",
      retained: null,
      order: [],
      tabs: new Map(),
      notice: null,
      diffMode: options.diffMode ?? "split",
      diffWrap: options.diffWrap ?? false,

      open: (commit, opts = {}) => {
        const id = tabIdOf(commit, opts.range);
        const s = get();
        const tab = s.tabs.get(id);
        if (tab) {
          const p: Partial<CommitTab> = {};
          if (opts.parent !== undefined && opts.parent !== tab.parent) {
            p.parent = opts.parent;
            p.view = null;
          }
          if (opts.fileKey !== undefined && opts.fileKey !== tab.fileKey) {
            p.fileKey = opts.fileKey;
            p.view = null;
          }
          // A reopened range takes the current commit data (a deepen can give the oldest
          // commit a parent), and its details are read again (Codex msg-007 item 3).
          if (opts.range) {
            p.commit = commit;
            p.range = opts.range;
            if (comparisonBase(opts.range.oldestCommit.parents) !== tabBase(tab)) p.view = null;
          }
          if (Object.keys(p).length > 0) patch(id, p);
          set({ active: id, retained: id });
          return;
        }
        if (s.order.length >= MAX_TABS) {
          set({ notice: TAB_LIMIT_NOTICE });
          return;
        }
        const tabs = new Map(s.tabs);
        tabs.set(id, {
          commit,
          range: opts.range ?? null,
          parent: opts.range ? 0 : (opts.parent ?? 0),
          fileKey: opts.fileKey ?? null,
          filter: "",
          collapsed: new Set(options.commitFolders?.() ?? []),
          view: null,
        });
        set({ active: id, retained: id, order: [...s.order, id], tabs, notice: null });
      },

      // Closing the active tab activates its left neighbor; History is left of the first tab.
      close: (id) => {
        const s = get();
        const target = id ?? s.active;
        const at = s.order.indexOf(target);
        if (target === "history" || at < 0) return;
        const order = s.order.filter((x) => x !== target);
        const tabs = new Map(s.tabs);
        tabs.delete(target);
        const active = s.active === target ? (at > 0 ? s.order[at - 1] : "history") : s.active;
        const retained = s.retained !== target ? s.retained : active === "history" ? null : active;
        set({ active, retained, order, tabs, notice: null });
      },

      activate: (id) => {
        if (id === "history") set({ active: id });
        else if (get().tabs.has(id)) set({ active: id, retained: id });
      },

      // ⌘1 is History, ⌘2…⌘9 are the first eight commit tabs.
      activateIndex: (n) => {
        const id = n === 1 ? "history" : n >= 2 ? get().order[n - 2] : undefined;
        if (id === undefined) return false;
        get().activate(id);
        return true;
      },

      selectFile: (key, id = get().active) => {
        const tab = get().tabs.get(id);
        if (tab && tab.fileKey !== key) patch(id, { fileKey: key, view: null });
      },
      saveView: (id, view) => patch(id, { view }),
      // The file stays when the new comparison has it (checked by the commit view when the new
      // details arrive), else the first file is selected; the saved view is dropped.
      setParent: (parent) => {
        const tab = activeTab(get());
        if (
          !tab ||
          tab.range ||
          parent === tab.parent ||
          parent < 0 ||
          parent >= tab.commit.parents.length
        )
          return;
        patchActive({ parent, view: null });
      },
      setFilter: (filter) => patchActive({ filter }),
      toggleFolder: (key) => {
        const tab = activeTab(get());
        if (!tab) return;
        const collapsed = new Set(tab.collapsed);
        if (collapsed.has(key)) collapsed.delete(key);
        else collapsed.add(key);
        patchActive({ collapsed });
        options.onFolderToggle?.(key, collapsed.has(key));
      },
      setDiffMode: (diffMode) => {
        if (diffMode === get().diffMode) return;
        set({ diffMode });
        options.onDiffMode?.(diffMode);
      },
      setDiffWrap: (diffWrap) => {
        if (diffWrap === get().diffWrap) return;
        set({ diffWrap });
        options.onDiffWrap?.(diffWrap);
      },
      dismissNotice: () => set({ notice: null }),
    };
  });
}
