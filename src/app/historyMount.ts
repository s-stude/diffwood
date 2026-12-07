import { useEffect, useRef } from "react";
import { useStore } from "zustand";
import {
  closeDetails,
  closeHistory,
  getBranches,
  getCommits,
  getRepositoryInfo,
  historyEpoch,
  startHistory,
} from "../services/git";
import { createIntents } from "../services/intents";
import type { RepositoryInfo } from "../services/types";
import { currentHistory, registerHistory, unregisterHistory } from "./currentHistory";
import { createHistoryStore, type HistoryDeps, type HistoryStore } from "./history";
import { appStore } from "./store";

const intents = createIntents({ historyEpoch, closeHistory, closeDetails });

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

// Makes the history store in an effect (not in render) and disposes it in the cleanup.
// Returns the live store of this root#openedId, or null until the effect has run.
export function useHistoryStore(
  repository: RepositoryInfo,
  openedId: number,
  deps: HistoryDeps = historyDeps,
): HistoryStore | null {
  const head = useRef(repository.head);
  const root = repository.root;
  useEffect(() => {
    const store = createHistoryStore(root, openedId, head.current, deps);
    registerHistory(store);
    void store.getState().load();
    return () => {
      unregisterHistory(store);
      store.getState().dispose();
    };
  }, [root, openedId, deps]);
  const store = useStore(currentHistory, (s) => s.store);
  if (!store) return null;
  const { root: storeRoot, openedId: storeOpened } = store.getState();
  return storeRoot === root && storeOpened === openedId ? store : null;
}
