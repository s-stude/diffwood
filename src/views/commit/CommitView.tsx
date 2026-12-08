import { useEffect, useMemo } from "react";
import { useStore } from "zustand";
import type { DetailsStore } from "../../app/details";
import type { TabsStore } from "../../app/tabs";
import { comparisonBase } from "../../services/compare";
import { fileKey, firstFileKey } from "../../services/fileTree";
import ChangedFiles from "./ChangedFiles";

type Props = { tabs: TabsStore; details: DetailsStore };

// The tab reads its own details (the `tab` slot), with the first parent as the base. Closing the
// tab clears the store, which stops a slow read.
function useTabDetails(tabs: TabsStore, details: DetailsStore) {
  const oid = useStore(tabs, (s) => s.commit?.commit.oid);
  const parents = useStore(tabs, (s) => s.commit?.commit.parents);
  useEffect(() => {
    if (oid && parents) details.getState().show(oid, comparisonBase(parents, 0));
    else if (details.getState().key) details.getState().clear();
  }, [details, oid, parents]);
}

// A tab opened without a file (double-click on a commit, Enter, "Open in tab") selects the
// first file of the tree once the details are there.
function useFirstFile(tabs: TabsStore, details: DetailsStore) {
  const tab = useStore(tabs, (s) => s.commit);
  const d = useStore(details, (s) => s.details);
  useEffect(() => {
    if (!tab || tab.fileKey !== null || !d || d.oid !== tab.commit.oid) return;
    const first = firstFileKey(d.files);
    if (first) tabs.getState().selectFile(first);
  }, [tabs, tab, d]);
}

export default function CommitView({ tabs, details }: Props) {
  useTabDetails(tabs, details);
  useFirstFile(tabs, details);
  const tab = useStore(tabs, (s) => s.commit);
  const d = useStore(details, (s) => s.details);
  const file = useMemo(() => {
    if (!tab || !d || d.oid !== tab.commit.oid || tab.fileKey === null) return null;
    return d.files.find((f) => fileKey(f) === tab.fileKey) ?? null;
  }, [tab, d]);
  if (!tab) return null;
  return (
    <div className="flex min-h-0 flex-1">
      <ChangedFiles tab={tab} tabs={tabs} details={details} />
      <main className="flex min-w-0 flex-1 flex-col" aria-label="Diff">
        {file ? (
          <div className="flex h-[46px] shrink-0 items-center gap-3 border-b border-line px-4">
            <span className="truncate font-semibold" data-testid="diff-file">
              {file.path}
            </span>
          </div>
        ) : null}
      </main>
    </div>
  );
}
