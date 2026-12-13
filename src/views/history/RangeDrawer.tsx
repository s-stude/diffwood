import { useMemo, useState } from "react";
import { useStore } from "zustand";
import { X } from "lucide-react";
import { sameKey, type DetailsStore } from "../../app/details";
import type { HistoryStore, RangeSelection } from "../../app/history";
import { fullDate } from "../../services/format";
import { diffCommand, type CommitRange } from "../../services/range";
import type { CommitDetails } from "../../services/types";
import { LOADING_DELAY, useDelayed } from "../../components/useDelayed";
import { CopyText, Files, FilterField, Notice } from "./CommitDrawer";

type Props = {
  store: HistoryStore;
  details: DetailsStore;
  width: number;
  range: RangeSelection;
  commitRange: CommitRange;
  base: string | null;
  onOpen?: (fileKey?: string) => void;
  filter?: string;
  onFilter?: (filter: string) => void;
};

const SUBJECTS_SHOWN = 8;

const short = (oid: string) => oid.slice(0, 7);

// The drawer for a range of adjacent rows (docs/plans/completed/multi-commit-diff.md, Design → Drawer for a
// range). The details shown belong to the full range key: newest, base and selection identity.
export default function RangeDrawer({
  store,
  details,
  width,
  range,
  commitRange,
  base,
  onOpen,
  ...props
}: Props) {
  const d = useStore(details, (s) => s.details);
  const key = useStore(details, (s) => s.key);
  const error = useStore(details, (s) => s.error);
  const loading = useStore(details, (s) => s.loading);
  const showLoading = useDelayed(loading, LOADING_DELAY);
  const [ownFilter, setOwnFilter] = useState("");
  const filter = props.filter ?? ownFilter;
  const setFilter = props.onFilter ?? setOwnFilter;
  const { newest, oldest, commits } = range;
  const mine: CommitDetails | null =
    d &&
    sameKey(key, { oid: newest.oid, base, range: commitRange }) &&
    d.oid === newest.oid &&
    d.base === base
      ? d
      : null;
  const ownError = sameKey(key, { oid: newest.oid, base, range: commitRange }) ? error : null;
  const invalid = ownError?.code === "range_invalid";
  const authors = useMemo(() => new Set(commits.map((c) => c.author)).size, [commits]);
  const more = commits.length - SUBJECTS_SHOWN;

  return (
    <aside
      className="flex min-h-0 shrink-0 flex-col border-l border-line bg-white"
      style={{ width }}
      aria-label="Commit range"
    >
      <div className="shrink-0 px-4 pt-3">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-[11px] font-semibold text-mute">Commit range</span>
          <button
            type="button"
            onClick={store.getState().closeDrawer}
            title="Close (Esc)"
            aria-label="Close details"
            className="-mr-1.5 flex h-6 w-6 items-center justify-center rounded text-mute hover:bg-[#f0f1f3]"
          >
            <X size={14} />
          </button>
        </div>
      </div>
      <div
        className="max-h-[50%] min-h-0 shrink-0 overflow-y-auto border-b border-line px-4 pb-3"
        data-testid="drawer-top"
      >
        <h3 className="text-[15px] leading-snug font-semibold">{`${commits.length} commits`}</h3>
        <div className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-[12px]">
          <span className="text-mute">Range</span>
          <span className="flex min-w-0 items-center gap-1.5">
            <span
              className="truncate font-mono select-text"
              title={`${oldest.oid} – ${newest.oid}`}
            >
              {`${short(oldest.oid)} – ${short(newest.oid)} (both included)`}
            </span>
            {/* Only validated details give a command: a refused range has no real comparison. */}
            {mine ? (
              <CopyText text={diffCommand(mine.base, mine.oid)} title="Copy the git diff command" />
            ) : null}
          </span>
          <span className="text-mute">Authors</span>
          <span className="truncate">{authors === 1 ? newest.author : `${authors} authors`}</span>
          <span className="text-mute">Dates</span>
          <span>{`${fullDate(oldest.time)} – ${fullDate(newest.time)}`}</span>
        </div>
        <ul className="mt-3 space-y-0.5 text-[12px]" data-testid="range-subjects">
          {commits.slice(0, SUBJECTS_SHOWN).map((c) => (
            <li key={c.oid} className="flex min-w-0 gap-2">
              <span className="shrink-0 font-mono text-mute">{short(c.oid)}</span>
              <span className="truncate">{c.subject}</span>
            </li>
          ))}
          {more > 0 ? <li className="text-mute">{`and ${more} more`}</li> : null}
        </ul>
      </div>
      <div className="flex h-9 shrink-0 items-center gap-2 border-b border-[#f0f0f2] px-4">
        <span className="font-semibold">
          Changed files
          {mine ? ` (${mine.totalFiles.toLocaleString("en-US")})` : ""}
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
        {invalid ? <Notice tone="warn">{ownError.message}</Notice> : null}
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
      {mine && mine.files.length > 0 ? <FilterField value={filter} onChange={setFilter} /> : null}
      <div className="flex min-h-[72px] flex-1 flex-col overflow-hidden" data-testid="drawer-files">
        {mine ? (
          <Files d={mine} store={store} filter={filter} onOpen={onOpen} />
        ) : invalid ? null : ownError ? (
          <div className="px-4 py-3" role="alert">
            <div className="text-delfg">{ownError.message}</div>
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
      {onOpen && !invalid ? (
        <div className="flex shrink-0 items-center gap-2 border-t border-line px-4 py-2.5">
          <button
            type="button"
            onClick={() => onOpen()}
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
