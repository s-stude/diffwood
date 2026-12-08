import { useEffect, useRef } from "react";
import { useStore } from "zustand";
import {
  closeDetails,
  closeFileDiff,
  closeHistory,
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
import { createDetailsStore, type DetailsDeps, type DetailsStore } from "./details";
import { countedDetails } from "./devStats";
import { createHistoryStore, type HistoryDeps, type HistoryStore } from "./history";
import { appStore } from "./store";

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
    getCommitDetails: (intent, root, oid, parent) =>
      getCommitDetails(slot, intent, root, oid, parent),
    closeDetails: (intent) => closeDetails(slot, intent),
    nextIntent: intents.next,
  };
}

const drawerDeps = detailsDepsFor("drawer");

export const detailsDeps: DetailsDeps = {
  ...drawerDeps,
  getCommitDetails: countedDetails(drawerDeps.getCommitDetails),
};

const detailsOf = new WeakMap<HistoryStore, DetailsStore>();

// The details store of a history store: made and disposed with it in `useHistoryStore`.
export function useDetailsStore(history: HistoryStore | null): DetailsStore | null {
  return history ? (detailsOf.get(history) ?? null) : null;
}

// Makes the history store in an effect (not in render) and disposes it in the cleanup.
// Returns the live store of this root#openedId, or null until the effect has run.
export function useHistoryStore(
  repository: RepositoryInfo,
  openedId: number,
  deps: HistoryDeps = historyDeps,
  details: DetailsDeps = detailsDeps,
): HistoryStore | null {
  const head = useRef(repository.head);
  const root = repository.root;
  useEffect(() => {
    const store = createHistoryStore(root, openedId, head.current, deps);
    const detailsStore = createDetailsStore(root, details);
    detailsOf.set(store, detailsStore);
    registerHistory(store);
    void store.getState().load();
    return () => {
      unregisterHistory(store);
      store.getState().dispose();
      detailsStore.getState().dispose();
    };
  }, [root, openedId, deps, details]);
  const store = useStore(currentHistory, (s) => s.store);
  if (!store) return null;
  const { root: storeRoot, openedId: storeOpened } = store.getState();
  return storeRoot === root && storeOpened === openedId ? store : null;
}
