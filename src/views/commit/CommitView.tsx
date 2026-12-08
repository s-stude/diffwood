import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import type { editor as MonacoEditor } from "monaco-editor/editor";
import { useStore } from "zustand";
import type { DetailsStore } from "../../app/details";
import { diffKey, type FileDiffStore } from "../../app/fileDiff";
import { targetTab, type CommitTab, type TabsStore } from "../../app/tabs";
import { LOADING_DELAY, useDelayed } from "../../components/useDelayed";
import { comparisonBase } from "../../services/compare";
import { diffNotices, formatSize } from "../../services/diffText";
import { fileKey, firstFileKey, visibleFileRows } from "../../services/fileTree";
import { editable } from "../history/useHistoryKeys";
import type { ChangedFile, FileDiff } from "../../services/types";
import ChangedFiles from "./ChangedFiles";
import DiffHeader from "./DiffHeader";
import DiffViewer, { type DiffInput, type DiffResult, type LineChange } from "./DiffViewer";

type Props = { tabs: TabsStore; details: DetailsStore; fileDiff: FileDiffStore };

const LIMIT_TEXT = "8 MB";

// The tab reads its own details (the `tab` slot), with the first parent as the base. Closing the
// tab clears the store, which stops a slow read.
function useTabDetails(tabs: TabsStore, details: DetailsStore) {
  const oid = useStore(tabs, (s) => targetTab(s)?.commit.oid);
  const parents = useStore(tabs, (s) => targetTab(s)?.commit.parents);
  useEffect(() => {
    if (oid && parents) details.getState().show(oid, comparisonBase(parents, 0));
    else if (details.getState().key) details.getState().clear();
  }, [details, oid, parents]);
}

// A tab opened without a file (double-click on a commit, Enter, "Open in tab") selects the
// first file of the tree once the details are there.
function useFirstFile(tabs: TabsStore, details: DetailsStore) {
  const tab = useStore(tabs, targetTab);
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
    if (!file) {
      // A new commit with no file yet (loading, empty, shallow, an error): the old read stops.
      fileDiff.getState().clear();
      return;
    }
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

type Step = (delta: 1 | -1) => void;

type AreaProps = {
  tab: CommitTab;
  file: ChangedFile;
  tabs: TabsStore;
  fileDiff: FileDiffStore;
  onStep: (step: Step) => void;
};

// Shows a change in the center of the modified side, or of the original side for a deletion.
function reveal(editor: MonacoEditor.IStandaloneDiffEditor | null, c: LineChange) {
  if (!editor) return;
  if (c.modifiedEndLineNumber === 0) {
    editor.getOriginalEditor().revealLineInCenter(c.originalStartLineNumber);
  } else {
    editor.getModifiedEditor().revealLineInCenter(c.modifiedStartLineNumber);
  }
}

function Notice({ children }: { children: string }) {
  return (
    <div
      className="shrink-0 border-b border-[#f1e1b8] bg-[#fff8e6] px-4 py-1.5 text-[11.5px] text-[#7a5a12]"
      data-testid="diff-notice"
    >
      {children}
    </div>
  );
}

function DiffArea({ tab, file, tabs, fileDiff, onStep }: AreaProps) {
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
  const list = useMemo(() => (result && result.key === key ? result.changes : []), [result, key]);
  const [nav, setNav] = useState<{ key: string | null; index: number }>({ key: null, index: 0 });
  const index = nav.key === key ? nav.index : 0;
  const editor = useRef<MonacoEditor.IStandaloneDiffEditor | null>(null);
  const onEditor = useCallback((e: MonacoEditor.IStandaloneDiffEditor | null) => {
    editor.current = e;
  }, []);
  const go = useCallback<Step>(
    (delta) => {
      if (list.length === 0) return;
      const next = Math.max(0, Math.min(list.length - 1, index + delta));
      setNav({ key, index: next });
      reveal(editor.current, list[next]);
    },
    [list, index, key],
  );
  useEffect(() => onStep(go), [onStep, go]);
  const notices = useMemo(() => (diff ? diffNotices(diff, file.status) : []), [diff, file.status]);
  const quitEarly = result !== null && result.key === key && result.quitEarly;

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
        change={index}
        changes={list.length}
        onPrevious={() => go(-1)}
        onNext={() => go(1)}
      />
      {notices.map((n) => (
        <Notice key={n}>{n}</Notice>
      ))}
      {quitEarly ? <Notice>The diff took too long; the file is shown as one change.</Notice> : null}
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
        <DiffViewer input={input} mode={mode} onDiff={onDiff} onEditor={onEditor} />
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

// Keys of the commit tab (docs/plans/completed/m5a-diff.md, Keyboard): ↑ ↓ move the file selection over
// the visible rows (not from a text field or the editor); ⌥↑ ⌥↓ go to the previous or next
// change, also from inside the editor. Capture phase, so Monaco does not take ⌥↑ ⌥↓ first.
function useCommitKeys(tabs: TabsStore, details: DetailsStore, step: RefObject<Step | null>) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const { active, tabs: open, selectFile } = tabs.getState();
      const tab = open.get(active);
      if (!tab || e.defaultPrevented || e.metaKey || e.ctrlKey) return;
      if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
      const delta = e.key === "ArrowDown" ? 1 : -1;
      const inEditor = e.target instanceof Element && e.target.closest(".monaco-editor") !== null;
      if (e.altKey) {
        if (e.shiftKey || (!inEditor && editable(e.target))) return;
        e.preventDefault();
        e.stopPropagation();
        step.current?.(delta);
        return;
      }
      if (e.shiftKey || inEditor || editable(e.target)) return;
      const d = details.getState().details;
      if (!d || d.oid !== tab.commit.oid) return;
      const rows = visibleFileRows(d.files, tab.collapsed, tab.filter).filter(
        (r) => r.type === "file",
      );
      if (rows.length === 0) return;
      e.preventDefault();
      const at = rows.findIndex((r) => r.key === tab.fileKey);
      const next =
        at < 0
          ? delta > 0
            ? 0
            : rows.length - 1
          : Math.max(0, Math.min(rows.length - 1, at + delta));
      selectFile(rows[next].key);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [tabs, details, step]);
}

export default function CommitView({ tabs, details, fileDiff }: Props) {
  useTabDetails(tabs, details);
  useFirstFile(tabs, details);
  const step = useRef<Step | null>(null);
  const onStep = useCallback((s: Step) => {
    step.current = s;
  }, []);
  useCommitKeys(tabs, details, step);
  const tab = useStore(tabs, targetTab);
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
        {file ? (
          <DiffArea
            key={tab.commit.oid}
            tab={tab}
            file={file}
            tabs={tabs}
            fileDiff={fileDiff}
            onStep={onStep}
          />
        ) : null}
      </main>
    </div>
  );
}
