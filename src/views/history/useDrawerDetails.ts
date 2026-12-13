import { useEffect, useMemo } from "react";
import { useStore } from "zustand";
import type { DetailsStore } from "../../app/details";
import { selectedRange, type HistoryStore } from "../../app/history";
import { comparisonBase } from "../../services/compare";
import { commitRange } from "../../services/range";

// The selected range with its identity and base; null for one commit.
export function useRange(store: HistoryStore) {
  const range = useStore(store, selectedRange);
  return useMemo(
    () =>
      range
        ? { range, cr: commitRange(range.commits), base: comparisonBase(range.oldest.parents) }
        : null,
    [range],
  );
}

// The drawer reads the selected commit while it is open; closing it (or clearing the
// selection) stops a slow read.
export function useDrawerDetails(
  store: HistoryStore,
  details: DetailsStore | null,
  range: ReturnType<typeof useRange>,
) {
  const selection = useStore(store, (s) => s.selection);
  const drawer = useStore(store, (s) => s.drawer);
  const oid = selection?.commit.oid;
  const parents = selection?.commit.parents;
  useEffect(() => {
    if (!details) return;
    if (drawer && range) details.getState().show(range.range.newest.oid, range.base, range.cr);
    else if (drawer && oid && parents) details.getState().show(oid, comparisonBase(parents));
    else details.getState().clear();
  }, [details, drawer, oid, parents, range]);
}
