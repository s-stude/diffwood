import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useStore } from "zustand";
import { Check, Copy, Search, X } from "lucide-react";
import { writeText } from "@tauri-apps/plugin-clipboard-manager";
import { sameKey, type DetailsStore } from "../../app/details";
import type { HistoryStore } from "../../app/history";
import { comparisonBase } from "../../services/compare";
import { fullDate, messageBody } from "../../services/format";
import { visibleFileRows } from "../../services/fileTree";
import { refsAt } from "../../services/refsAt";
import type { Commit, CommitDetails, Person } from "../../services/types";
import FileTree from "../../components/FileTree";
import { LOADING_DELAY, useDelayed } from "../../components/useDelayed";
import { RefBadges } from "./RefBadges";

type Props = {
  store: HistoryStore;
  details: DetailsStore;
  width: number;
  onOpen?: (commit: Commit, fileKey?: string) => void;
  // The files filter; HistoryDrawer keeps it while the drawer is open (also across ranges).
  filter?: string;
  onFilter?: (filter: string) => void;
};

const COPIED_FOR = 1400;

const samePerson = (a: Person, b: Person) =>
  a.name === b.name && a.email === b.email && a.time === b.time;

export function Notice({
  children,
  tone = "mute",
}: {
  children: ReactNode;
  tone?: "mute" | "warn";
}) {
  const cls =
    tone === "warn"
      ? "border-[#f1e1b8] bg-[#fff8e6] text-[#7a5a12]"
      : "border-[#f0f0f2] bg-[#fafafb] text-mute";
  return <div className={`border-b px-4 py-1.5 text-[11.5px] ${cls}`}>{children}</div>;
}

function CopyHash({ oid }: { oid: string }) {
  return <CopyText text={oid} title="Copy full hash" />;
}

export function CopyText({ text, title }: { text: string; title: string }) {
  const [copied, setCopied] = useState<string | null>(null);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(null), COPIED_FOR);
    return () => clearTimeout(t);
  }, [copied]);
  const on = copied === text;
  return (
    <>
      <button
        type="button"
        onClick={() => {
          void writeText(text).then(
            () => setCopied(text),
            () => undefined,
          );
        }}
        title={title}
        aria-label={title}
        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded hover:bg-[#f0f1f3] ${on ? "text-addfg" : "text-mute"}`}
      >
        {on ? <Check size={12} /> : <Copy size={12} />}
      </button>
      {on ? <span className="text-[11px] text-addfg">Copied</span> : null}
    </>
  );
}

export function Files({
  d,
  store,
  filter,
  onOpen,
}: {
  d: CommitDetails;
  store: HistoryStore;
  filter: string;
  onOpen?: (fileKey: string) => void;
}) {
  const collapsed = useStore(store, (s) => s.fileFolders);
  const [selected, setSelected] = useState<string | null>(null);
  const none = useMemo(
    () => filter !== "" && visibleFileRows(d.files, collapsed, filter).length === 0,
    [d.files, collapsed, filter],
  );
  if (d.boundary) return null;
  if (d.files.length === 0) return <div className="px-4 py-3 text-mute">No changed files</div>;
  if (none) return <div className="px-4 py-3 text-mute">No matching files</div>;
  return (
    <FileTree
      files={d.files}
      collapsed={collapsed}
      onToggle={store.getState().toggleFileFolder}
      selected={selected}
      onSelect={setSelected}
      onOpen={onOpen}
      filter={filter}
    />
  );
}

// The files filter of the drawer (docs/plans/completed/backlog-cleanup.md, Design → Drawer filter): it stays
// while stepping through commits and goes with the drawer. Esc leaves the field (useHistoryKeys).
export function FilterField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <label className="mx-4 my-1.5 flex h-[26px] shrink-0 items-center gap-1.5 rounded-md border border-line bg-white px-2 focus-within:border-acc focus-within:ring-2 focus-within:ring-[#2f6fdb33]">
      <Search size={13} className="shrink-0 text-mute" />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Filter files"
        aria-label="Filter files"
        className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-[#9aa0a8]"
      />
    </label>
  );
}

export default function CommitDrawer({ store, details, width, onOpen, ...props }: Props) {
  const selection = useStore(store, (s) => s.selection);
  const refs = useStore(store, (s) => s.refs);
  const head = useStore(store, (s) => s.head);
  const findFailed = useStore(store, (s) => s.findFailed);
  const finding = useStore(store, (s) => s.finding);
  const d = useStore(details, (s) => s.details);
  const key = useStore(details, (s) => s.key);
  const storeError = useStore(details, (s) => s.error);
  const loading = useStore(details, (s) => s.loading);
  const { closeDrawer, selectOid } = store.getState();
  const labels = useMemo(() => refsAt(refs, head), [refs, head]);
  const showLoading = useDelayed(loading, LOADING_DELAY);
  const [ownFilter, setOwnFilter] = useState("");
  const filter = props.filter ?? ownFilter;
  const setFilter = props.onFilter ?? setOwnFilter;
  if (!selection) return null;
  const c = selection.commit;
  // Data and errors of this commit's own request only (first parent, no range): a range result
  // for the same newest commit can still be in the store for one render (Codex msg-014).
  const base = comparisonBase(c.parents);
  const own = sameKey(key, { oid: c.oid, base });
  const mine = own && d && d.oid === c.oid && d.base === base ? d : null;
  const error = own ? storeError : null;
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
            . Select another parent in the commit tab.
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
      {mine?.boundary || mine?.files.length === 0 ? null : (
        <FilterField value={filter} onChange={setFilter} />
      )}
      <div className="flex min-h-[72px] flex-1 flex-col overflow-hidden" data-testid="drawer-files">
        {mine ? (
          <Files
            d={mine}
            store={store}
            filter={filter}
            onOpen={onOpen ? (key) => onOpen(c, key) : undefined}
          />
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
      {onOpen ? (
        <div className="flex shrink-0 items-center gap-2 border-t border-line px-4 py-2.5">
          <button
            type="button"
            onClick={() => onOpen(c)}
            title="Open in tab (Enter)"
            className="h-7 rounded-md border border-line bg-white px-3 font-medium hover:bg-[#f6f6f7]"
          >
            Open in tab
          </button>
          <span className="text-[11px] text-mute">or double-click a file</span>
        </div>
      ) : null}
    </aside>
  );
}
