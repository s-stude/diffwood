import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import type { editor as MonacoEditor } from "monaco-editor/editor";
import { useStore } from "zustand";
import { sameKey, type DetailsKey, type DetailsState, type DetailsStore } from "../../app/details";
import { diffKey, type FileDiffStore } from "../../app/fileDiff";
import {
  tabBase,
  tabId,
  targetTab,
  type CommitTab,
  type TabRange,
  type TabsStore,
} from "../../app/tabs";
import { LOADING_DELAY, useDelayed } from "../../components/useDelayed";
import { devDiff } from "../../diff/devDiff";
import { FOLD_MAX_CHANGES } from "../../diff/options";
import { diffNotices, formatSize } from "../../services/diffText";
import { fileKey, firstFileKey, visibleFileRows } from "../../services/fileTree";
import { logKey } from "../../app/keyLog";
import { isModalOpen } from "../../app/modal";
import { editable } from "../history/useHistoryKeys";
import type { ChangedFile, CommitDetails, FileDiff } from "../../services/types";
import SidebarHandle from "../../components/SidebarHandle";
import { useSidebarWidth } from "../../components/sidebarWidth";
import ChangedFiles from "./ChangedFiles";
import CommitBar from "./CommitBar";
import DiffHeader from "./DiffHeader";
import DiffViewer, {
  type DiffInput,
  type DiffResult,
  type LineChange,
  type Restored,
  type ViewStore,
} from "./DiffViewer";

type Props = { tabs: TabsStore; details: DetailsStore; fileDiff: FileDiffStore };

const LIMIT_TEXT = "8 MB";
export const MAX_SIDE_LINES = 200_000;

// The reader target (docs/plans/completed/m5b-tabs.md, Design → Requests): the active commit tab, or the
// retained one while History is active. Only its keys are read.
export type Target = { tabId: string; tab: CommitTab; base: string | null };

const targetOf = (tab: CommitTab): Target => ({ tabId: tabId(tab), tab, base: tabBase(tab) });

const keyOf = (tab: CommitTab): DetailsKey =>
  tab.range
    ? { oid: tab.commit.oid, base: tabBase(tab), range: tab.range }
    : { oid: tab.commit.oid, base: tabBase(tab) };

function useTarget(tabs: TabsStore): Target | null {
  const tab = useStore(tabs, targetTab);
  return useMemo(() => (tab ? targetOf(tab) : null), [tab]);
}

// Details of the target only, with the base of its parent. No target clears the store, which
// stops a slow read. The cache keeps the results of the open tabs only.
function useTabDetails(tabs: TabsStore, details: DetailsStore, target: Target | null) {
  const oid = target?.tab.commit.oid;
  const base = target?.base;
  const range: TabRange | null | undefined = target?.tab.range;
  useEffect(() => {
    if (oid !== undefined && base !== undefined) details.getState().show(oid, base, range);
    else if (details.getState().key) details.getState().clear();
  }, [details, oid, base, range]);
  const open = useStore(tabs, (s) => s.tabs);
  useEffect(() => {
    details.getState().retain([...open.values()].map(keyOf));
  }, [details, open]);
}

// The details of this target: the store's key is the full comparison key of the target
// (commit, base and, for a range, the selection identity), and the details have its commit and base.
export function detailsFor(
  s: Pick<DetailsState, "key" | "details">,
  target: Target | null,
): CommitDetails | null {
  const d = s.details;
  if (!d || !target || !sameKey(s.key, keyOf(target.tab))) return null;
  return d.oid === target.tab.commit.oid && d.base === target.base ? d : null;
}

// A tab opened without a file (double-click on a commit, Enter, "Open in tab") selects the
// first file of the tree once its details are there; so does a tab whose file is not in a new
// comparison (another parent). An empty comparison selects nothing.
function useFirstFile(tabs: TabsStore, mine: CommitDetails | null, target: Target | null) {
  useEffect(() => {
    if (!target || !mine) return;
    const key = target.tab.fileKey;
    if (key !== null && mine.files.some((f) => fileKey(f) === key)) return;
    const first = firstFileKey(mine.files);
    if (first !== key) tabs.getState().selectFile(first, target.tabId);
  }, [tabs, target, mine]);
}

// The selected file's diff of the target; no target or no file clears it.
function useSelectedDiff(target: Target | null, file: ChangedFile | null, fileDiff: FileDiffStore) {
  const oid = target?.tab.commit.oid;
  const base = target?.base;
  const range = target?.tab.range != null;
  useEffect(() => {
    if (oid === undefined || base === undefined || !file) {
      fileDiff.getState().clear();
      return;
    }
    const path = { text: file.path, ...(file.pathBytes ? { bytes: file.pathBytes } : {}) };
    const oldPath =
      file.oldPath !== undefined
        ? { text: file.oldPath, ...(file.oldPathBytes ? { bytes: file.oldPathBytes } : {}) }
        : null;
    fileDiff.getState().show(diffKey(oid, base, fileKey(file)), {
      oid,
      base,
      path,
      oldPath,
      ...(range ? { range } : {}),
    });
  }, [fileDiff, oid, base, file, range]);
}

// The current diff key of a tab: a view saved for another file or parent no longer applies.
function tabDiffKey(tab: CommitTab): string | null {
  if (tab.fileKey === null) return null;
  return diffKey(tab.commit.oid, tabBase(tab), tab.fileKey);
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
  if (diff.state === "too_many_lines") {
    const lines = Math.max(diff.old?.lines ?? 0, diff.new?.lines ?? 0);
    return (
      <>
        {`This file has too many lines to compare (${lines.toLocaleString("en-US")} lines; ` +
          `limit ${MAX_SIDE_LINES.toLocaleString("en-US")})`}
      </>
    );
  }
  if (diff.state === "too_large") {
    const largest = Math.max(diff.old?.size ?? 0, diff.new?.size ?? 0);
    return <>{`This file is too large to show (${formatSize(largest)}; limit ${LIMIT_TEXT})`}</>;
  }
  return <>The file content is not in this partial clone.</>;
}

type Step = (delta: 1 | -1) => void;

type AreaProps = {
  target: Target | null;
  file: ChangedFile | null;
  shown: boolean;
  tabs: TabsStore;
  fileDiff: FileDiffStore;
  onStep: (step: Step | null) => void;
};

// The lines of a change on the modified side, or on the original side for a pure deletion.
function changeSide(c: LineChange): { side: "original" | "modified"; range: MonacoRange } {
  const deletion = c.modifiedEndLineNumber === 0;
  const start = deletion ? c.originalStartLineNumber : c.modifiedStartLineNumber;
  const end = deletion ? c.originalEndLineNumber : c.modifiedEndLineNumber;
  return {
    side: deletion ? "original" : "modified",
    range: {
      startLineNumber: start,
      startColumn: 1,
      endLineNumber: Math.max(start, end),
      endColumn: 1,
    },
  };
}

type MonacoRange = {
  startLineNumber: number;
  startColumn: number;
  endLineNumber: number;
  endColumn: number;
};

function sideEditor(editor: MonacoEditor.IStandaloneDiffEditor, side: "original" | "modified") {
  return side === "original" ? editor.getOriginalEditor() : editor.getModifiedEditor();
}

// Shows a change only when it is off screen, so a short file does not jump.
function reveal(editor: MonacoEditor.IStandaloneDiffEditor | null, c: LineChange) {
  if (!editor) return;
  const { side, range } = changeSide(c);
  sideEditor(editor, side).revealRangeInCenterIfOutsideViewport(range);
}

// The mark of the current change: a whole-line decoration (class in app.css) on its side.
function useCurrentMark(
  editor: RefObject<MonacoEditor.IStandaloneDiffEditor | null>,
  current: LineChange | null,
) {
  const marks = useRef<{
    editor: MonacoEditor.IStandaloneDiffEditor;
    original: MonacoEditor.IEditorDecorationsCollection;
    modified: MonacoEditor.IEditorDecorationsCollection;
  } | null>(null);
  useEffect(() => {
    const e = editor.current;
    if (!e) return;
    if (marks.current?.editor !== e) {
      marks.current = {
        editor: e,
        original: e.getOriginalEditor().createDecorationsCollection(),
        modified: e.getModifiedEditor().createDecorationsCollection(),
      };
    }
    const m = marks.current;
    m.original.clear();
    m.modified.clear();
    if (!current) return;
    const { side, range } = changeSide(current);
    m[side].set([{ range, options: { isWholeLine: true, className: "gv-current-change" } }]);
  }, [editor, current]);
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

function DiffArea({ target, file, shown, tabs, fileDiff, onStep }: AreaProps) {
  const key = useStore(fileDiff, (s) => s.key);
  const diff = useStore(fileDiff, (s) => s.diff);
  const error = useStore(fileDiff, (s) => s.error);
  const loading = useStore(fileDiff, (s) => s.loading);
  const mode = useStore(tabs, (s) => s.diffMode);
  const wrap = useStore(tabs, (s) => s.diffWrap);
  const showLoading = useDelayed(loading, LOADING_DELAY);
  const [result, setResult] = useState<DiffResult | null>(null);
  const owner = target?.tabId ?? null;
  const input = useMemo<DiffInput | null>(() => {
    if (!owner || !file || !key || !diff || diff.state !== "text") return null;
    return {
      key,
      owner,
      path: file.path,
      original: diff.old?.text ?? "",
      modified: diff.new?.text ?? "",
    };
  }, [owner, key, diff, file]);
  const onDiff = useCallback((r: DiffResult) => setResult(r), []);
  const list = useMemo(() => (result && result.key === key ? result.changes : []), [result, key]);
  const [nav, setNav] = useState<{ key: string | null; index: number | null }>({
    key: null,
    index: null,
  });
  // A new comparison starts at "– / N"; only a restored view of the same key brings its change
  // back (batch 2 review).
  if (nav.key !== key) setNav({ key, index: null });
  const index = nav.key === key && nav.index !== null && nav.index < list.length ? nav.index : null;
  const navRef = useRef({ key, index });
  useEffect(() => {
    navRef.current = { key, index };
  });
  const editor = useRef<MonacoEditor.IStandaloneDiffEditor | null>(null);
  const onEditor = useCallback((e: MonacoEditor.IStandaloneDiffEditor | null) => {
    editor.current = e;
  }, []);
  const views = useMemo<ViewStore>(
    () => ({
      get: (id) => tabs.getState().tabs.get(id)?.view ?? null,
      save: (id, view) => {
        const tab = tabs.getState().tabs.get(id);
        if (tab && tabDiffKey(tab) === view.key) tabs.getState().saveView(id, view);
      },
    }),
    [tabs],
  );
  const change = useCallback(() => navRef.current.index, []);
  const onRestored = useCallback((r: Restored) => {
    setNav({ key: r.key, index: r.change });
  }, []);
  // From "– / N", ⌥↓ goes to change 1 and ⌥↑ to change N; then it steps and stops at the ends.
  const go = useCallback<Step>(
    (delta) => {
      if (list.length === 0) return;
      const next =
        index === null
          ? delta > 0
            ? 0
            : list.length - 1
          : Math.max(0, Math.min(list.length - 1, index + delta));
      setNav({ key, index: next });
      reveal(editor.current, list[next]);
    },
    [list, index, key],
  );
  useCurrentMark(editor, index === null ? null : list[index]);
  useEffect(() => {
    onStep(go);
    devDiff.step = go;
    return () => {
      onStep(null);
      if (devDiff.step === go) devDiff.step = null;
    };
  }, [onStep, go]);
  const notices = useMemo(() => (diff && file ? diffNotices(diff, file.status) : []), [diff, file]);
  const quitEarly = result !== null && result.key === key && result.quitEarly;
  // DiffViewer folds unchanged lines only up to FOLD_MAX_CHANGES changes.
  const unfolded =
    result !== null && result.key === key && !quitEarly && list.length > FOLD_MAX_CHANGES;
  const base = target?.base ?? null;

  let cover = null;
  if (!file) {
    cover = null;
  } else if (error) {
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
      {file && target ? (
        <>
          <DiffHeader
            file={file}
            mode={mode}
            onMode={tabs.getState().setDiffMode}
            wrap={wrap}
            onWrap={tabs.getState().setDiffWrap}
            change={index}
            changes={list.length}
            onPrevious={() => go(-1)}
            onNext={() => go(1)}
          />
          {notices.map((n) => (
            <Notice key={n}>{n}</Notice>
          ))}
          {quitEarly ? (
            <Notice>The diff took too long; the file is shown as one change.</Notice>
          ) : null}
          {unfolded ? (
            <Notice>{`Unchanged lines are not folded: this file has more than ${FOLD_MAX_CHANGES.toLocaleString("en-US")} changes.`}</Notice>
          ) : null}
          {mode === "split" && diff?.state === "text" ? (
            <div className="flex h-[26px] shrink-0 items-center border-b border-line bg-[#fafafb] text-[12px] text-mute">
              <div className="flex-1 truncate border-r border-line px-3">
                {diff.old ? (
                  <>
                    {target.tab.range ? "Base" : "Parent"} ·{" "}
                    <span className="font-mono">{base?.slice(0, 7) ?? "—"}</span>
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
                    Commit · <span className="font-mono">{target.tab.commit.oid.slice(0, 7)}</span>
                  </>
                ) : (
                  "File deleted"
                )}
              </div>
            </div>
          ) : null}
        </>
      ) : null}
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <DiffViewer
          sides={diff?.state === "text" ? { old: diff.old !== null, new: diff.new !== null } : null}
          input={input}
          mode={mode}
          wrap={wrap}
          shown={shown}
          views={views}
          change={change}
          onDiff={onDiff}
          onEditor={onEditor}
          onRestored={onRestored}
        />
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
    // The decision is returned for the key log (GITVIEW_KEYLOG=1).
    const handle = (e: KeyboardEvent): string => {
      if (isModalOpen()) return "ignored: panel open";
      const { active, tabs: open, selectFile } = tabs.getState();
      const tab = open.get(active);
      if (!tab) return "ignored: not a commit tab";
      if (e.defaultPrevented) return "ignored: default prevented";
      if (e.metaKey || e.ctrlKey) return "ignored: ⌘ or ⌃";
      if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return "ignored: not ↑ ↓";
      const delta = e.key === "ArrowDown" ? 1 : -1;
      const inEditor = e.target instanceof Element && e.target.closest(".monaco-editor") !== null;
      if (e.altKey) {
        if (e.shiftKey) return "ignored: ⇧";
        if (!inEditor && editable(e.target)) return "ignored: text field";
        e.preventDefault();
        e.stopPropagation();
        if (!step.current) return "ignored: no diff";
        step.current(delta);
        return "change";
      }
      if (e.shiftKey) return "ignored: ⇧";
      if (inEditor) return "ignored: editor";
      if (editable(e.target)) return "ignored: text field";
      const d = detailsFor(details.getState(), targetOf(tab));
      if (!d) return "ignored: no details";
      const rows = visibleFileRows(d.files, tab.collapsed, tab.filter).filter(
        (r) => r.type === "file",
      );
      if (rows.length === 0) return "ignored: no files";
      e.preventDefault();
      const at = rows.findIndex((r) => r.key === tab.fileKey);
      const next =
        at < 0
          ? delta > 0
            ? 0
            : rows.length - 1
          : Math.max(0, Math.min(rows.length - 1, at + delta));
      selectFile(rows[next].key);
      return "file";
    };
    const onKey = (e: KeyboardEvent) => {
      const before = e.defaultPrevented;
      logKey(e, before, handle(e));
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [tabs, details, step]);
}

export default function CommitView({ tabs, details, fileDiff }: Props) {
  const target = useTarget(tabs);
  useTabDetails(tabs, details, target);
  const d = useStore(details, (s) => s.details);
  const key = useStore(details, (s) => s.key);
  const mine = useMemo(() => detailsFor({ key, details: d }, target), [key, d, target]);
  useFirstFile(tabs, mine, target);
  const step = useRef<Step | null>(null);
  const onStep = useCallback((s: Step | null) => {
    step.current = s;
  }, []);
  useCommitKeys(tabs, details, step);
  const anyOpen = useStore(tabs, (s) => s.order.length > 0);
  const shown = useStore(tabs, (s) => s.active !== "history");
  const file = useMemo(() => {
    if (!target || !mine || target.tab.fileKey === null) return null;
    return mine.files.find((f) => fileKey(f) === target.tab.fileKey) ?? null;
  }, [target, mine]);
  useSelectedDiff(target, file, fileDiff);
  const sidebar = useSidebarWidth();
  if (!anyOpen) return null;
  return (
    <div className="flex min-h-0 min-w-0 flex-1">
      {target ? (
        <>
          <ChangedFiles
            tab={target.tab}
            tabs={tabs}
            details={details}
            mine={mine}
            width={sidebar}
          />
          <SidebarHandle width={sidebar} />
        </>
      ) : null}
      <main className="flex min-w-0 flex-1 flex-col" aria-label="Diff">
        {target ? <CommitBar tab={target.tab} tabs={tabs} /> : null}
        <DiffArea
          target={target}
          file={file}
          shown={shown}
          tabs={tabs}
          fileDiff={fileDiff}
          onStep={onStep}
        />
      </main>
    </div>
  );
}
