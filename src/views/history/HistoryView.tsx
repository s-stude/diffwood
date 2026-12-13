import { useCallback, useLayoutEffect, useState } from "react";
import { useStore } from "zustand";
import { appStore } from "../../app/store";
import SidebarHandle from "../../components/SidebarHandle";
import { useSidebarWidth } from "../../components/sidebarWidth";
import type { DetailsStore } from "../../app/details";
import type { HistoryStore, RangeSelection } from "../../app/history";
import type { TabsStore } from "../../app/tabs";
import type { CommitRange } from "../../services/range";
import type { Commit } from "../../services/types";
import BranchExplorer from "./BranchExplorer";
import CommitTable from "./CommitTable";
import HistoryDrawer from "./HistoryDrawer";
import { useDevSteps } from "./devSteps";
import { drawerWidthFor } from "./drawerWidth";
import ResizeHandle from "./ResizeHandle";
import { useDrawerDetails, useRange } from "./useDrawerDetails";
import { useHistoryKeys } from "./useHistoryKeys";

type Props = { store: HistoryStore; details: DetailsStore | null; tabs: TabsStore };
type Open = (commit: Commit, fileKey?: string) => void;
type OpenRange = (range: RangeSelection, cr: CommitRange, fileKey?: string) => void;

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

function Main({
  store,
  details,
  onOpen,
  onOpenDrawer,
  onOpenRange,
}: {
  store: HistoryStore;
  details: DetailsStore | null;
  onOpen: Open;
  onOpenDrawer: Open;
  onOpenRange: OpenRange;
}) {
  const range = useRange(store);
  useDrawerDetails(store, details, range);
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
            onEnd={(drawerWidth) =>
              void appStore.getState().setPreferences((p) => ({ ...p, drawerWidth }))
            }
          />
          <HistoryDrawer
            store={store}
            details={details}
            width={width}
            range={range}
            onOpen={onOpenDrawer}
            onOpenRange={(key) => range && onOpenRange(range.range, range.cr, key)}
          />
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
  // The drawer's files come from the first-parent comparison, so its opens use parent 1.
  const onOpenDrawer = useCallback<Open>(
    (c, key) =>
      tabs.getState().open(c, key === undefined ? { parent: 0 } : { fileKey: key, parent: 0 }),
    [tabs],
  );
  const onOpenRange = useCallback<OpenRange>(
    (r, cr, key) =>
      tabs.getState().open(r.newest, {
        range: { ...cr, oldestCommit: r.oldest },
        ...(key === undefined ? {} : { fileKey: key }),
      }),
    [tabs],
  );
  const drawerOpen = useStore(store, (s) => s.drawer && s.selection !== null);
  const drawerWidth = useStore(store, (s) => s.drawerWidth);
  const reserved = drawerOpen ? drawerWidth : 0;
  const sidebar = useSidebarWidth(reserved);
  return (
    <div className="flex min-h-0 min-w-0 flex-1">
      <BranchExplorer store={store} width={sidebar} />
      <SidebarHandle width={sidebar} reserved={reserved} />
      <Main
        store={store}
        details={details}
        onOpen={onOpen}
        onOpenDrawer={onOpenDrawer}
        onOpenRange={onOpenRange}
      />
    </div>
  );
}
