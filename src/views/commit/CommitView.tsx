import { useCallback, useEffect, useMemo, useState } from "react";
import { useStore } from "zustand";
import type { DetailsStore } from "../../app/details";
import { diffKey, type FileDiffStore } from "../../app/fileDiff";
import type { CommitTab, TabsStore } from "../../app/tabs";
import { LOADING_DELAY, useDelayed } from "../../components/useDelayed";
import { comparisonBase } from "../../services/compare";
import { formatSize } from "../../services/diffText";
import { fileKey, firstFileKey } from "../../services/fileTree";
import type { ChangedFile, FileDiff } from "../../services/types";
import ChangedFiles from "./ChangedFiles";
import DiffHeader from "./DiffHeader";
import DiffViewer, { type DiffInput, type DiffResult } from "./DiffViewer";

type Props = { tabs: TabsStore; details: DetailsStore; fileDiff: FileDiffStore };

const LIMIT_TEXT = "10 MB";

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

// The selected file's diff; closing the tab clears it.
function useSelectedDiff(tab: CommitTab | null, file: ChangedFile | null, fileDiff: FileDiffStore) {
  const oid = tab?.commit.oid;
  const parents = tab?.commit.parents;
  useEffect(() => {
    if (!oid || !parents) {
      fileDiff.getState().clear();
      return;
    }
    if (!file) return;
    const base = comparisonBase(parents, 0);
    const path = { text: file.path, ...(file.pathBytes ? { bytes: file.pathBytes } : {}) };
    const oldPath =
      file.oldPath !== undefined
        ? { text: file.oldPath, ...(file.oldPathBytes ? { bytes: file.oldPathBytes } : {}) }
        : null;
    fileDiff.getState().show(diffKey(oid, base, fileKey(file)), { oid, base, path, oldPath });
  }, [fileDiff, oid, parents, file]);
}

function sizes(d: FileDiff): string {
  const s = [d.old?.size, d.new?.size].filter((x): x is number => typeof x === "number");
  return s.map(formatSize).join(" → ");
}

function StateText({ diff }: { diff: FileDiff }) {
  if (diff.state === "binary") {
    const s = sizes(diff);
    return <>Binary file — not shown{s ? ` (${s})` : ""}</>;
  }
  if (diff.state === "too_large") {
    const largest = Math.max(diff.old?.size ?? 0, diff.new?.size ?? 0);
    return <>{`This file is too large to show (${formatSize(largest)}; limit ${LIMIT_TEXT})`}</>;
  }
  return <>The file content is not in this partial clone.</>;
}

type AreaProps = {
  tab: CommitTab;
  file: ChangedFile;
  tabs: TabsStore;
  fileDiff: FileDiffStore;
};

function DiffArea({ tab, file, tabs, fileDiff }: AreaProps) {
  const key = useStore(fileDiff, (s) => s.key);
  const diff = useStore(fileDiff, (s) => s.diff);
  const error = useStore(fileDiff, (s) => s.error);
  const loading = useStore(fileDiff, (s) => s.loading);
  const mode = useStore(tabs, (s) => s.diffMode);
  const showLoading = useDelayed(loading, LOADING_DELAY);
  const [result, setResult] = useState<DiffResult | null>(null);
  const base = comparisonBase(tab.commit.parents, 0);
  const input = useMemo<DiffInput | null>(() => {
    if (!key || !diff || diff.state !== "text") return null;
    return { key, path: file.path, original: diff.old?.text ?? "", modified: diff.new?.text ?? "" };
  }, [key, diff, file.path]);
  const onDiff = useCallback((r: DiffResult) => setResult(r), []);
  const changes = result && result.key === key ? result.changes.length : 0;

  let cover = null;
  if (error) {
    cover = (
      <div role="alert">
        <div className="text-delfg">{error.message}</div>
        <button type="button" onClick={() => fileDiff.getState().retry()} className="mt-1 text-acc">
          Retry
        </button>
      </div>
    );
  } else if (diff && diff.state !== "text") {
    cover = <StateText diff={diff} />;
  } else if (!diff && showLoading) {
    cover = "Loading…";
  }

  return (
    <>
      <DiffHeader
        file={file}
        mode={mode}
        onMode={tabs.getState().setDiffMode}
        change={0}
        changes={changes}
        onPrevious={() => undefined}
        onNext={() => undefined}
      />
      {mode === "split" && diff?.state === "text" ? (
        <div className="flex h-[26px] shrink-0 items-center border-b border-line bg-[#fafafb] text-[12px] text-mute">
          <div className="flex-1 truncate border-r border-line px-3">
            {diff.old ? (
              <>
                Parent · <span className="font-mono">{base?.slice(0, 7) ?? "—"}</span>
                {file.oldPath !== undefined ? (
                  <>
                    {" "}
                    · <span className="font-mono">{file.oldPath}</span>
                  </>
                ) : null}
              </>
            ) : (
              "File did not exist"
            )}
          </div>
          <div className="flex-1 truncate px-3">
            {diff.new ? (
              <>
                Commit · <span className="font-mono">{tab.commit.oid.slice(0, 7)}</span>
              </>
            ) : (
              "File deleted"
            )}
          </div>
        </div>
      ) : null}
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <DiffViewer input={input} mode={mode} onDiff={onDiff} />
        {cover ? (
          <div
            className="absolute inset-0 z-10 bg-white px-4 py-3 text-mute"
            data-testid="diff-state"
          >
            {cover}
          </div>
        ) : null}
      </div>
    </>
  );
}

export default function CommitView({ tabs, details, fileDiff }: Props) {
  useTabDetails(tabs, details);
  useFirstFile(tabs, details);
  const tab = useStore(tabs, (s) => s.commit);
  const d = useStore(details, (s) => s.details);
  const file = useMemo(() => {
    if (!tab || !d || d.oid !== tab.commit.oid || tab.fileKey === null) return null;
    return d.files.find((f) => fileKey(f) === tab.fileKey) ?? null;
  }, [tab, d]);
  useSelectedDiff(tab, file, fileDiff);
  if (!tab) return null;
  return (
    <div className="flex min-h-0 min-w-0 flex-1">
      <ChangedFiles tab={tab} tabs={tabs} details={details} />
      <main className="flex min-w-0 flex-1 flex-col" aria-label="Diff">
        {file ? <DiffArea tab={tab} file={file} tabs={tabs} fileDiff={fileDiff} /> : null}
      </main>
    </div>
  );
}
