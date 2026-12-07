import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useStore } from "zustand";
import { Check, Copy, X } from "lucide-react";
import { writeText } from "@tauri-apps/plugin-clipboard-manager";
import type { DetailsStore } from "../../app/details";
import type { HistoryStore } from "../../app/history";
import { fullDate, messageBody } from "../../services/format";
import { refsAt } from "../../services/refsAt";
import type { CommitDetails, Person } from "../../services/types";
import FileTree from "./FileTree";
import { RefBadges } from "./RefBadges";

type Props = { store: HistoryStore; details: DetailsStore; width: number };

const LOADING_DELAY = 150;
const COPIED_FOR = 1400;

const samePerson = (a: Person, b: Person) =>
  a.name === b.name && a.email === b.email && a.time === b.time;

function Notice({ children, tone = "mute" }: { children: ReactNode; tone?: "mute" | "warn" }) {
  const cls =
    tone === "warn"
      ? "border-[#f1e1b8] bg-[#fff8e6] text-[#7a5a12]"
      : "border-[#f0f0f2] bg-[#fafafb] text-mute";
  return <div className={`border-b px-4 py-1.5 text-[11.5px] ${cls}`}>{children}</div>;
}

function useDelayed(on: boolean, ms: number) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (!on) return;
    const t = setTimeout(() => setShown(true), ms);
    return () => {
      clearTimeout(t);
      setShown(false);
    };
  }, [on, ms]);
  return on && shown;
}

function CopyHash({ oid }: { oid: string }) {
  const [copied, setCopied] = useState<string | null>(null);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(null), COPIED_FOR);
    return () => clearTimeout(t);
  }, [copied]);
  const on = copied === oid;
  return (
    <>
      <button
        type="button"
        onClick={() => {
          void writeText(oid).then(
            () => setCopied(oid),
            () => undefined,
          );
        }}
        title="Copy full hash"
        aria-label="Copy full hash"
        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded hover:bg-[#f0f1f3] ${on ? "text-addfg" : "text-mute"}`}
      >
        {on ? <Check size={12} /> : <Copy size={12} />}
      </button>
      {on ? <span className="text-[11px] text-addfg">Copied</span> : null}
    </>
  );
}

function Files({ d, store }: { d: CommitDetails; store: HistoryStore }) {
  const collapsed = useStore(store, (s) => s.fileFolders);
  if (d.boundary) return null;
  if (d.files.length === 0) return <div className="px-4 py-3 text-mute">No changed files</div>;
  return (
    <FileTree files={d.files} collapsed={collapsed} onToggle={store.getState().toggleFileFolder} />
  );
}

export default function CommitDrawer({ store, details, width }: Props) {
  const selection = useStore(store, (s) => s.selection);
  const refs = useStore(store, (s) => s.refs);
  const head = useStore(store, (s) => s.head);
  const findFailed = useStore(store, (s) => s.findFailed);
  const finding = useStore(store, (s) => s.finding);
  const d = useStore(details, (s) => s.details);
  const error = useStore(details, (s) => s.error);
  const loading = useStore(details, (s) => s.loading);
  const { closeDrawer, selectOid } = store.getState();
  const labels = useMemo(() => refsAt(refs, head), [refs, head]);
  const showLoading = useDelayed(loading, LOADING_DELAY);
  if (!selection) return null;
  const c = selection.commit;
  const mine = d && d.oid === c.oid ? d : null;
  const body = mine ? messageBody(mine.message) : "";
  const commitLabels = labels.get(c.oid);

  return (
    <aside
      className="flex min-h-0 shrink-0 flex-col border-l border-line bg-white"
      style={{ width }}
      aria-label="Commit details"
    >
      <div className="shrink-0 px-4 pt-3">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-[11px] font-semibold text-mute">Commit details</span>
          <button
            type="button"
            onClick={closeDrawer}
            title="Close (Esc)"
            aria-label="Close details"
            className="-mr-1.5 flex h-6 w-6 items-center justify-center rounded text-mute hover:bg-[#f0f1f3]"
          >
            <X size={14} />
          </button>
        </div>
      </div>
      {/* Message and metadata scroll together in at most half of the drawer; the notices can
          shrink, and the files keep at least 72 px, so nothing above can hide the files. */}
      <div
        className="max-h-[50%] min-h-0 shrink-0 overflow-y-auto border-b border-line"
        data-testid="drawer-top"
      >
        <div className="max-h-[30vh] overflow-y-auto px-4" data-testid="drawer-message">
          <h3 className="text-[15px] leading-snug font-semibold break-words select-text">
            {c.subject}
          </h3>
          {body ? (
            <p className="mt-1.5 text-[12.5px] leading-[18px] break-words whitespace-pre-wrap text-[#4b5563] select-text">
              {body}
            </p>
          ) : null}
        </div>
        <div className="px-4 pb-3">
          <div className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-[12px]">
            <span className="text-mute">Hash</span>
            <span className="flex min-w-0 items-center gap-1.5">
              <span className="truncate font-mono select-text" title={c.oid}>
                {c.oid.slice(0, 20)}…
              </span>
              <CopyHash oid={c.oid} />
            </span>
            <span className="text-mute">Author</span>
            <span
              className="truncate"
              title={mine ? `${mine.author.name} <${mine.author.email}>` : c.author}
            >
              {mine ? mine.author.name : c.author}
              {mine ? <span className="text-mute"> &lt;{mine.author.email}&gt;</span> : null}
            </span>
            <span className="text-mute">Date</span>
            <span>{fullDate(c.time)}</span>
            {mine && !samePerson(mine.author, mine.committer) ? (
              <>
                <span className="text-mute">Committer</span>
                <span
                  className="truncate"
                  title={`${mine.committer.name} <${mine.committer.email}>`}
                >
                  {mine.committer.name}
                  <span className="text-mute"> &lt;{mine.committer.email}&gt;</span>
                </span>
                <span className="text-mute">Committed</span>
                <span>{fullDate(mine.committer.time)}</span>
              </>
            ) : null}
            {commitLabels ? (
              <>
                <span className="text-mute">Refs</span>
                <span className="min-w-0">
                  <RefBadges labels={commitLabels} max={3} />
                </span>
              </>
            ) : null}
            <span className="text-mute">Parents</span>
            <span className="flex flex-wrap gap-x-2">
              {c.boundary ? (
                <span className="text-mute">not available (shallow clone)</span>
              ) : c.parents.length === 0 ? (
                <span className="text-mute">none</span>
              ) : (
                c.parents.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => void selectOid(p)}
                    title={p}
                    className="font-mono text-acc hover:underline"
                  >
                    {p.slice(0, 7)}
                  </button>
                ))
              )}
            </span>
          </div>
        </div>
      </div>
      <div className="flex h-9 shrink-0 items-center gap-2 border-b border-[#f0f0f2] px-4">
        <span className="font-semibold">
          Changed files
          {mine && !mine.boundary ? ` (${mine.totalFiles.toLocaleString("en-US")})` : ""}
        </span>
        {mine && mine.additions !== null && mine.deletions !== null ? (
          <span className="ml-auto flex gap-2 tabular-nums">
            <span className="font-medium text-addfg">
              +{mine.additions.toLocaleString("en-US")}
            </span>
            <span className="font-medium text-delfg">
              −{mine.deletions.toLocaleString("en-US")}
            </span>
          </span>
        ) : null}
      </div>
      <div className="min-h-0 shrink overflow-y-auto" data-testid="drawer-notices">
        {c.parents.length > 1 ? (
          <Notice>
            Compared with first parent <span className="font-mono">{c.parents[0].slice(0, 7)}</span>
            . Other parents: in the commit tab (later).
          </Notice>
        ) : null}
        {finding ? <Notice>Looking for the parent in the history…</Notice> : null}
        {findFailed ? <Notice tone="warn">{findFailed}</Notice> : null}
        {mine?.boundary ? (
          <Notice tone="warn">
            The parent commit is not in this shallow clone, so the changes are not known.
          </Notice>
        ) : null}
        {mine?.notes.includes("renames_skipped") ? (
          <Notice tone="warn">
            Rename detection was skipped: too many files (diff.renameLimit).
          </Notice>
        ) : null}
        {mine?.notes.includes("lines_unavailable") ? (
          <Notice>
            Line counts are not shown and only exact renames are found: file contents are not in
            this partial clone.
          </Notice>
        ) : null}
      </div>
      <div className="flex min-h-[72px] flex-1 flex-col overflow-hidden" data-testid="drawer-files">
        {mine ? (
          <Files d={mine} store={store} />
        ) : error ? (
          <div className="px-4 py-3" role="alert">
            <div className="text-delfg">{error.message}</div>
            <button
              type="button"
              onClick={() => details.getState().retry()}
              className="mt-1 text-acc"
            >
              Retry
            </button>
          </div>
        ) : showLoading ? (
          <div className="px-4 py-3 text-mute">Loading…</div>
        ) : null}
      </div>
    </aside>
  );
}
