import { createStore, type StoreApi } from "zustand";
import type { Commit } from "../services/types";

// History plus at most one commit tab (docs/plans/completed/m5a-diff.md, Design → Tabs). M5b adds more
// tabs, deduplication, ⌘W and ⌘1…9.
export type TabId = "history" | "commit";
export type DiffMode = "split" | "inline";

export type CommitTab = {
  commit: Commit;
  fileKey: string | null;
  filter: string;
  collapsed: ReadonlySet<string>;
};

export type TabsState = {
  active: TabId;
  commit: CommitTab | null;
  diffMode: DiffMode;
  open: (commit: Commit, fileKey?: string) => void;
  close: () => void;
  activate: (id: TabId) => void;
  selectFile: (key: string) => void;
  setFilter: (filter: string) => void;
  toggleFolder: (key: string) => void;
  setDiffMode: (mode: DiffMode) => void;
};

export type TabsStore = StoreApi<TabsState>;

// The diff mode lives for the app session, across repository opens (saved to disk in M6).
export type TabsSession = { diffMode: DiffMode };
export const tabsSession: TabsSession = { diffMode: "split" };

export function createTabsStore(session: TabsSession = tabsSession): TabsStore {
  return createStore<TabsState>()((set, get) => {
    const update = (patch: Partial<CommitTab>) => {
      const tab = get().commit;
      if (tab) set({ commit: { ...tab, ...patch } });
    };
    return {
      active: "history",
      commit: null,
      diffMode: session.diffMode,

      open: (commit, fileKey) => {
        const tab = get().commit;
        if (tab && tab.commit.oid === commit.oid) {
          set({
            active: "commit",
            commit: fileKey === undefined ? tab : { ...tab, fileKey },
          });
          return;
        }
        set({
          active: "commit",
          commit: { commit, fileKey: fileKey ?? null, filter: "", collapsed: new Set() },
        });
      },

      close: () => set({ active: "history", commit: null }),

      activate: (id) => {
        if (id === "commit" && !get().commit) return;
        set({ active: id });
      },

      selectFile: (key) => update({ fileKey: key }),
      setFilter: (filter) => update({ filter }),
      toggleFolder: (key) => {
        const tab = get().commit;
        if (!tab) return;
        const collapsed = new Set(tab.collapsed);
        if (collapsed.has(key)) collapsed.delete(key);
        else collapsed.add(key);
        update({ collapsed });
      },
      setDiffMode: (diffMode) => {
        session.diffMode = diffMode;
        set({ diffMode });
      },
    };
  });
}
