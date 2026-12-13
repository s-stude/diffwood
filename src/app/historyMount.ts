import { useEffect, useRef } from "react";
import { useStore } from "zustand";
import {
  closeDetails,
  closeFileDiff,
  closeHistory,
  getFileDiff,
  getBranches,
  getCommitDetails,
  getCommits,
  getRepositoryInfo,
  historyEpoch,
  startHistory,
} from "../services/git";
import { createIntents } from "../services/intents";
import type { DetailsSlot, RepositoryInfo } from "../services/types";
import { currentHistory, registerHistory, unregisterHistory } from "./currentHistory";
import {
  createDetailsStore,
  DRAWER_CACHE_BUDGET,
  type DetailsDeps,
  type DetailsStore,
} from "./details";
import { createFileDiffStore, type FileDiffDeps, type FileDiffStore } from "./fileDiff";
import { countedDetails, countedFileDiff } from "./devStats";
import { createHistoryStore, type HistoryDeps, type HistoryStore } from "./history";
import { folderList, repoPrefs, withFolder, withRepo, type Preferences } from "./preferences";
import { appStore } from "./store";
import { createTabsStore, type TabsStore } from "./tabs";

const intents = createIntents({ historyEpoch, closeHistory, closeDetails, closeFileDiff });

// Called once at app start: the page claims its epoch even if it never shows history.
export function claimHistoryEpoch(): Promise<void> {
  return intents.claim().then(
    () => undefined,
    () => undefined,
  );
}

export const historyDeps: HistoryDeps = {
  getBranches,
  getRepositoryInfo,
  startHistory,
  getCommits,
  closeHistory,
  nextIntent: intents.next,
  setRepositoryInfo: (info, openedId) => appStore.getState().setRepositoryInfo(info, openedId),
};

export function detailsDepsFor(slot: DetailsSlot): DetailsDeps {
  return {
    getCommitDetails: (intent, root, oid, parent, range) =>
      getCommitDetails(slot, intent, root, oid, parent, range),
    closeDetails: (intent) => closeDetails(slot, intent),
    nextIntent: intents.next,
  };
}

const drawerDeps = detailsDepsFor("drawer");

export const detailsDeps: DetailsDeps = {
  ...drawerDeps,
  getCommitDetails: countedDetails(drawerDeps.getCommitDetails),
};

export const tabDetailsDeps = detailsDepsFor("tab");

export const fileDiffDeps: FileDiffDeps = {
  getFileDiff: countedFileDiff(getFileDiff),
  closeFileDiff,
  nextIntent: intents.next,
};

// Where the stores of an open repository read and write the saved preferences.
export type PrefsAccess = {
  get: () => Preferences;
  set: (update: (p: Preferences) => Preferences) => void;
};

export const appPrefs: PrefsAccess = {
  get: () => appStore.getState().preferences,
  set: (update) => void appStore.getState().setPreferences(update),
};

// The history store starts with the repository's saved folders, "all lanes" and the drawer
// width; its folder and lane changes are written back. The tab store starts with the app's diff
// mode and seeds each new tab with the repository's commit folders.
function connectPrefs(store: HistoryStore, root: string, prefs: PrefsAccess): () => void {
  return store.subscribe((s, prev) => {
    if (s.collapsed !== prev.collapsed)
      prefs.set((p) => withRepo(p, root, { branchFolders: folderList(s.collapsed) }));
    if (s.fileFolders !== prev.fileFolders)
      prefs.set((p) => withRepo(p, root, { drawerFolders: folderList(s.fileFolders) }));
    if (s.allLanes !== prev.allLanes) prefs.set((p) => withRepo(p, root, { allLanes: s.allLanes }));
  });
}

function tabsWithPrefs(root: string, prefs: PrefsAccess): TabsStore {
  return createTabsStore({
    diffMode: prefs.get().diffMode,
    diffWrap: prefs.get().diffWrap,
    commitFolders: () => repoPrefs(prefs.get(), root).commitFolders,
    onDiffMode: (diffMode) => prefs.set((p) => ({ ...p, diffMode })),
    onDiffWrap: (diffWrap) => prefs.set((p) => ({ ...p, diffWrap })),
    onFolderToggle: (key, collapsed) =>
      prefs.set((p) =>
        withRepo(p, root, {
          commitFolders: withFolder(repoPrefs(p, root).commitFolders, key, collapsed),
        }),
      ),
  });
}

const detailsOf = new WeakMap<HistoryStore, DetailsStore>();
const tabsOf = new WeakMap<HistoryStore, TabsStore>();
const tabDetailsOf = new WeakMap<HistoryStore, DetailsStore>();
const fileDiffOf = new WeakMap<HistoryStore, FileDiffStore>();

// The details store of a history store: made and disposed with it in `useHistoryStore`.
export function useDetailsStore(history: HistoryStore | null): DetailsStore | null {
  return history ? (detailsOf.get(history) ?? null) : null;
}

// The tab store and the details store of the commit tab, made and disposed with the history
// store (docs/plans/completed/m5a-diff.md, Design → Tabs).
export function useTabsStore(history: HistoryStore | null): TabsStore | null {
  return history ? (tabsOf.get(history) ?? null) : null;
}

// The tab store of the open repository, for ⌘1…9 and the "Close Tab" menu event.
export function currentTabs(): TabsStore | null {
  const store = currentHistory.getState().store;
  return store ? (tabsOf.get(store) ?? null) : null;
}

export function useTabDetailsStore(history: HistoryStore | null): DetailsStore | null {
  return history ? (tabDetailsOf.get(history) ?? null) : null;
}

export function useFileDiffStore(history: HistoryStore | null): FileDiffStore | null {
  return history ? (fileDiffOf.get(history) ?? null) : null;
}

// Makes the history store in an effect (not in render) and disposes it in the cleanup.
// Returns the live store of this root#openedId, or null until the effect has run.
export function useHistoryStore(
  repository: RepositoryInfo,
  openedId: number,
  deps: HistoryDeps = historyDeps,
  details: DetailsDeps = detailsDeps,
  tabDetails: DetailsDeps = tabDetailsDeps,
  fileDiffs: FileDiffDeps = fileDiffDeps,
  prefs: PrefsAccess = appPrefs,
): HistoryStore | null {
  const head = useRef(repository.head);
  const root = repository.root;
  useEffect(() => {
    const saved = prefs.get();
    const repo = repoPrefs(saved, root);
    const store = createHistoryStore(root, openedId, head.current, deps, {
      collapsed: repo.branchFolders,
      allLanes: repo.allLanes,
      drawerWidth: saved.drawerWidth,
      fileFolders: repo.drawerFolders,
    });
    const disconnect = connectPrefs(store, root, prefs);
    const detailsStore = createDetailsStore(root, details, {
      cache: { budget: DRAWER_CACHE_BUDGET },
    });
    const tabDetailsStore = createDetailsStore(root, tabDetails, { cache: {} });
    detailsOf.set(store, detailsStore);
    tabsOf.set(store, tabsWithPrefs(root, prefs));
    tabDetailsOf.set(store, tabDetailsStore);
    const fileDiffStore = createFileDiffStore(root, fileDiffs);
    fileDiffOf.set(store, fileDiffStore);
    registerHistory(store);
    void store.getState().load();
    return () => {
      disconnect();
      unregisterHistory(store);
      store.getState().dispose();
      detailsStore.getState().dispose();
      tabDetailsStore.getState().dispose();
      fileDiffStore.getState().dispose();
    };
  }, [root, openedId, deps, details, tabDetails, fileDiffs, prefs]);
  const store = useStore(currentHistory, (s) => s.store);
  if (!store) return null;
  const { root: storeRoot, openedId: storeOpened } = store.getState();
  return storeRoot === root && storeOpened === openedId ? store : null;
}
