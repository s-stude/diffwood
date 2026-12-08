import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import { useStore } from "zustand";
import type { DetailsStore } from "../../app/details";
import type { HistoryStore } from "../../app/history";
import type { TabsStore } from "../../app/tabs";
import { comparisonBase } from "../../services/compare";
import type { Commit } from "../../services/types";
import BranchExplorer from "./BranchExplorer";
import CommitDrawer from "./CommitDrawer";
import CommitTable from "./CommitTable";
import { useDevSteps } from "./devSteps";
import { drawerWidthFor } from "./drawerWidth";
import ResizeHandle from "./ResizeHandle";
import { useHistoryKeys } from "./useHistoryKeys";

type Props = { store: HistoryStore; details: DetailsStore | null; tabs: TabsStore };
type Open = (commit: Commit, fileKey?: string) => void;

function useWidth() {
  const [el, setEl] = useState<HTMLElement | null>(null);
  const [width, setWidth] = useState(0);
  const ref = useCallback((node: HTMLElement | null) => {
    setEl(node);
    setWidth(node?.clientWidth ?? 0);
  }, []);
  useLayoutEffect(() => {
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, [el]);
  return [width, ref] as const;
}

// The drawer reads the selected commit while it is open; closing it (or clearing the
// selection) stops a slow read.
function useDrawerDetails(store: HistoryStore, details: DetailsStore | null) {
  const selection = useStore(store, (s) => s.selection);
  const drawer = useStore(store, (s) => s.drawer);
  const oid = selection?.commit.oid;
  const parents = selection?.commit.parents;
  useEffect(() => {
    if (!details) return;
    if (drawer && oid && parents) details.getState().show(oid, comparisonBase(parents));
    else details.getState().clear();
  }, [details, drawer, oid, parents]);
}

function Main({
  store,
  details,
  onOpen,
}: {
  store: HistoryStore;
  details: DetailsStore | null;
  onOpen: Open;
}) {
  useDrawerDetails(store, details);
  useDevSteps(store, details);
  const open = useStore(store, (s) => s.drawer && s.selection !== null);
  const drawerWidth = useStore(store, (s) => s.drawerWidth);
  const [main, measure] = useWidth();
  const width = drawerWidthFor(drawerWidth, main);
  return (
    <div ref={measure} className="flex min-h-0 min-w-0 flex-1">
      <CommitTable store={store} onOpen={onOpen} />
      {open && details ? (
        <>
          <ResizeHandle
            width={width}
            clamp={(w) => drawerWidthFor(w, main)}
            onResize={store.getState().setDrawerWidth}
          />
          <CommitDrawer store={store} details={details} width={width} onOpen={onOpen} />
        </>
      ) : null}
    </div>
  );
}

export default function HistoryView({ store, details, tabs }: Props) {
  useHistoryKeys(store, tabs);
  const onOpen = useCallback<Open>(
    (c, key) => tabs.getState().open(c, key === undefined ? undefined : { fileKey: key }),
    [tabs],
  );
  return (
    <div className="flex min-h-0 min-w-0 flex-1">
      <BranchExplorer store={store} />
      <Main store={store} details={details} onOpen={onOpen} />
    </div>
  );
}
