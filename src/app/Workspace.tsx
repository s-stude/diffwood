import { useStore } from "zustand";
import { useSidebarWidth } from "../components/sidebarWidth";
import TabBar from "../components/TabBar";
import type { RepositoryInfo } from "../services/types";
import CommitView from "../views/commit/CommitView";
import { useDevDiffs } from "../views/commit/devDiffs";
import { useDevTab } from "../views/commit/devTab";
import { useDevTabs } from "../views/commit/devTabs";
import { useDevRange } from "../views/history/devRange";
import HistoryView from "../views/history/HistoryView";
import type { DetailsStore } from "./details";
import type { FileDiffStore } from "./fileDiff";
import type { HistoryStore } from "./history";
import {
  useDetailsStore,
  useFileDiffStore,
  useHistoryStore,
  useTabDetailsStore,
  useTabsStore,
} from "./historyMount";
import type { TabsStore } from "./tabs";

type Props = { repository: RepositoryInfo; openedId: number };

type ViewsProps = {
  store: HistoryStore;
  details: DetailsStore | null;
  tabs: TabsStore;
  tabDetails: DetailsStore;
  fileDiff: FileDiffStore;
};

// Both views stay mounted (docs/plans/completed/m5a-diff.md, Design → Tabs): they overlap, and the inactive
// one is invisible (it keeps its layout box and scroll position) and inert.
export function Views({ store, details, tabs, tabDetails, fileDiff }: ViewsProps) {
  useDevTab(store, tabs, tabDetails, fileDiff);
  useDevDiffs(store, tabs, tabDetails, fileDiff);
  useDevTabs(store, tabs, tabDetails, fileDiff);
  useDevRange(store, tabs, details);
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
        <CommitView tabs={tabs} details={tabDetails} fileDiff={fileDiff} />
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
  const fileDiff = useFileDiffStore(store);
  const sidebar = useSidebarWidth();
  return (
    <>
      <TabBar tabs={tabs} />
      {store && tabs && tabDetails && fileDiff ? (
        <Views
          store={store}
          details={details}
          tabs={tabs}
          tabDetails={tabDetails}
          fileDiff={fileDiff}
        />
      ) : (
        <div className="flex min-h-0 flex-1">
          <aside className="shrink-0 border-r border-line bg-side" style={{ width: sidebar }} />
        </div>
      )}
    </>
  );
}
