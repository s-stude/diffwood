import { createStore, useStore } from "zustand";
import type { HistoryStore } from "./history";

// The live history store of the open repository, for the refresh button and ⌘R.
// StrictMode runs effects setup → cleanup → setup: unregister only removes the same store,
// so the cleanup of the first store cannot remove the second one.
export const currentHistory = createStore<{ store: HistoryStore | null }>()(() => ({
  store: null,
}));

export function registerHistory(store: HistoryStore) {
  currentHistory.setState({ store });
}

export function unregisterHistory(store: HistoryStore) {
  if (currentHistory.getState().store === store) currentHistory.setState({ store: null });
}

export function useCurrentHistory(): HistoryStore | null {
  return useStore(currentHistory, (s) => s.store);
}
