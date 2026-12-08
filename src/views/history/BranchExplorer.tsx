import { useMemo } from "react";
import { useStore } from "zustand";
import { ChevronDown, ChevronRight, GitBranch, Search, Tag, X } from "lucide-react";
import { HEAD_REV, type HistoryStore } from "../../app/history";
import { buildRows, type TreeRow } from "../../services/refsTree";

type Props = { store: HistoryStore; width?: number };

function Highlight({ text, match }: { text: string; match: [number, number] | null }) {
  if (!match) return <>{text}</>;
  const [a, b] = match;
  return (
    <>
      {text.slice(0, a)}
      <mark className="rounded-sm bg-[#fde68a] text-inherit">{text.slice(a, b)}</mark>
      {text.slice(b)}
    </>
  );
}

const rowBase = "flex h-6 shrink-0 items-center text-left";

export default function BranchExplorer({ store, width = 240 }: Props) {
  const refs = useStore(store, (s) => s.refs);
  const head = useStore(store, (s) => s.head);
  const selected = useStore(store, (s) => s.selected);
  const query = useStore(store, (s) => s.query);
  const collapsed = useStore(store, (s) => s.collapsed);
  const loadingRefs = useStore(store, (s) => s.loadingRefs);
  const refsError = useStore(store, (s) => s.refsError);
  const { select, setQuery, toggle, retry } = store.getState();

  const rows = useMemo(() => buildRows(refs, query, collapsed), [refs, query, collapsed]);
  const headFull = head.kind === "branch" ? `refs/heads/${head.name}` : null;
  const searching = query.trim() !== "";

  const renderRow = (row: TreeRow) => {
    switch (row.type) {
      case "section":
        return (
          <div key={row.key} className="mt-1">
            <button
              type="button"
              onClick={() => toggle(row.key)}
              className={`${rowBase} w-full gap-1 px-2 font-semibold hover:bg-[#ececef]`}
            >
              {row.collapsed ? (
                <ChevronRight size={12} className="text-mute" />
              ) : (
                <ChevronDown size={12} className="text-mute" />
              )}
              {row.title}
              <span className="ml-auto text-[11px] font-normal text-mute">{row.count}</span>
            </button>
            {row.key === "local" && head.kind === "detached" && !searching && !row.collapsed ? (
              <button
                type="button"
                onClick={() => void select(HEAD_REV)}
                title="Detached HEAD — checked out"
                className={`${rowBase} mx-1.5 w-[calc(100%-12px)] gap-1.5 rounded-[5px] pr-2 pl-[17px] ${
                  selected === HEAD_REV
                    ? "bg-sel font-semibold text-[#1d4ed8]"
                    : "hover:bg-[#ececef]"
                }`}
              >
                <GitBranch size={12} className={selected === HEAD_REV ? "" : "text-mute"} />
                <span className="flex-1 truncate">HEAD (detached at {head.oid.slice(0, 7)})</span>
                <span className="h-[7px] w-[7px] shrink-0 rounded-full bg-[#22a05a]" />
              </button>
            ) : null}
          </div>
        );
      case "folder":
        return (
          <button
            key={row.key}
            type="button"
            onClick={() => toggle(row.key)}
            style={{ paddingLeft: 10 + row.depth * 14 }}
            className={`${rowBase} w-full gap-1 pr-2 text-[#3d4148] hover:bg-[#ececef]`}
          >
            {row.collapsed ? (
              <ChevronRight size={12} className="text-mute" />
            ) : (
              <ChevronDown size={12} className="text-mute" />
            )}
            <span className="truncate">{row.name}</span>
          </button>
        );
      case "ref": {
        const r = row.ref;
        const on = selected === r.full;
        const isHead = r.full === headFull;
        const Icon = r.kind === "tag" ? Tag : GitBranch;
        const usable = r.target !== null;
        return (
          <button
            key={r.full}
            type="button"
            disabled={!usable}
            onClick={() => void select(r.full)}
            title={
              usable
                ? `${r.name}${isHead ? " — checked out" : ""}`
                : `${r.name} — points to a tree or a file, not a commit`
            }
            aria-current={on ? "true" : undefined}
            style={{ paddingLeft: 17 + row.depth * 14 }}
            className={`${rowBase} mx-1.5 w-[calc(100%-12px)] gap-1.5 rounded-[5px] pr-2 ${
              on
                ? "bg-sel font-semibold text-[#1d4ed8]"
                : usable
                  ? "hover:bg-[#ececef]"
                  : "text-mute opacity-60"
            }`}
          >
            <Icon size={12} className={on ? "" : "text-mute"} />
            <span className="flex-1 truncate">
              <Highlight text={row.label} match={row.match} />
            </span>
            {isHead ? (
              <span
                className="h-[7px] w-[7px] shrink-0 rounded-full bg-[#22a05a]"
                title="Checked out (HEAD)"
                data-testid="head-dot"
              />
            ) : null}
          </button>
        );
      }
      case "more":
        return (
          <div key={row.key} className="flex h-6 items-center pl-[24px] text-[12px] text-mute">
            {row.hidden} more — refine the search
          </div>
        );
    }
  };

  let body;
  if (refsError) {
    body = (
      <div className="px-4 py-6 text-[12px]">
        <div className="text-delfg">{refsError.message}</div>
        <button type="button" onClick={() => void retry()} className="mt-1 text-acc">
          Retry
        </button>
      </div>
    );
  } else if (loadingRefs && refs.length === 0) {
    body = <div className="px-4 py-6 text-[12px] text-mute">Loading branches…</div>;
  } else if (rows.length === 0 && searching) {
    body = (
      <div className="px-4 py-6 text-[12px] text-mute">
        No branches match “{query}”.
        <br />
        <button type="button" onClick={() => setQuery("")} className="mt-1 text-acc">
          Clear search
        </button>
      </div>
    );
  } else {
    body = rows.map(renderRow);
  }

  return (
    <aside className="flex shrink-0 flex-col border-r border-line bg-side" style={{ width }}>
      <div className="px-3 pt-3 pb-2">
        <div className="mb-2 text-[11px] font-semibold text-mute">Branches</div>
        <label className="flex h-[26px] items-center gap-1.5 rounded-md border border-line bg-white px-2 focus-within:border-acc focus-within:ring-2 focus-within:ring-[#2f6fdb33]">
          <Search size={13} className="text-mute" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search branches"
            aria-label="Search branches"
            spellCheck={false}
            className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-[#9aa0a8]"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              title="Clear search"
              className="text-mute"
            >
              <X size={12} />
            </button>
          ) : null}
        </label>
      </div>
      <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto pb-3">{body}</div>
    </aside>
  );
}
