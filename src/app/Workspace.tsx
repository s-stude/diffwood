import { useStore } from "zustand";
import TabBar from "../components/TabBar";
import type { RepositoryInfo } from "../services/types";
import CommitView from "../views/commit/CommitView";
import { useDevTab } from "../views/commit/devTab";
import HistoryView from "../views/history/HistoryView";
import type { DetailsStore } from "./details";
import type { HistoryStore } from "./history";
import { useDetailsStore, useHistoryStore, useTabDetailsStore, useTabsStore } from "./historyMount";
import type { TabsStore } from "./tabs";

type Props = { repository: RepositoryInfo; openedId: number };

type ViewsProps = {
  store: HistoryStore;
  details: DetailsStore | null;
  tabs: TabsStore;
  tabDetails: DetailsStore;
};

// Both views stay mounted (docs/plans/m5a-diff.md, Design → Tabs): they overlap, and the inactive
// one is invisible (it keeps its layout box and scroll position) and inert.
export function Views({ store, details, tabs, tabDetails }: ViewsProps) {
  useDevTab(store, tabs, tabDetails);
  const active = useStore(tabs, (s) => s.active);
  const history = active === "history";
  return (
    <div className="relative min-h-0 flex-1">
      <div
        className={`absolute inset-0 flex ${history ? "" : "invisible"}`}
        inert={!history}
        data-testid="history-view"
      >
        <HistoryView store={store} details={details} tabs={tabs} />
      </div>
      <div
        className={`absolute inset-0 flex ${history ? "invisible" : ""}`}
        inert={history}
        data-testid="commit-view"
      >
        <CommitView tabs={tabs} details={tabDetails} />
      </div>
    </div>
  );
}

// The views of one opened repository; AppShell keys it by root and open, so a new open makes
// new stores.
export default function Workspace({ repository, openedId }: Props) {
  const store = useHistoryStore(repository, openedId);
  const details = useDetailsStore(store);
  const tabs = useTabsStore(store);
  const tabDetails = useTabDetailsStore(store);
  return (
    <>
      <TabBar tabs={tabs} />
      {store && tabs && tabDetails ? (
        <Views store={store} details={details} tabs={tabs} tabDetails={tabDetails} />
      ) : (
        <div className="flex min-h-0 flex-1">
          <aside className="w-[240px] shrink-0 border-r border-line bg-side" />
        </div>
      )}
    </>
  );
}
