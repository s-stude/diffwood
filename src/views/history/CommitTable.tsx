import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useStore } from "zustand";
import { useVirtualizer } from "@tanstack/react-virtual";
import { ChevronsLeftRight, ChevronsRightLeft, TriangleAlert, X } from "lucide-react";
import { HEAD_REV, rangeHigh, rangeLow, type HistoryStore } from "../../app/history";
import { fullDate, shortDate } from "../../services/format";
import type { GraphRows } from "../../graph/rows";
import { refsAt, type Label } from "../../services/refsAt";
import type { Commit } from "../../services/types";
import { AUTHOR, columnsFor, DATE, HASH, REFS, type Columns } from "./columns";
import { useDevAutoScroll } from "./devAutoScroll";
import { GraphCell } from "./GraphCell";
import { HEADER, ROW, scrollFor } from "./rowScroll";
import { RefBadges } from "./RefBadges";

type Props = { store: HistoryStore; onOpen?: (commit: Commit) => void };

const FOOTER = 48;
const LOAD_AHEAD = 100;

type Measured = { el: HTMLElement | null; width: number };

// The usable width (`clientWidth` leaves out a scrollbar) of an element that can mount and
// unmount (the scroller exists only while rows show). The callback ref measures on mount.
function useMeasured() {
  const [m, setM] = useState<Measured>({ el: null, width: 0 });
  const ref = useCallback(
    (el: HTMLElement | null) => setM({ el, width: el?.clientWidth ?? 0 }),
    [],
  );
  useLayoutEffect(() => {
    const el = m.el;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => setM({ el, width: el.clientWidth }));
    ro.observe(el);
    return () => ro.disconnect();
  }, [m.el]);
  return [m, ref] as const;
}

type HeaderProps = {
  cols: Columns;
  lanes: number;
  expanded: boolean;
  onToggle: () => void;
};

function Header({ cols, lanes, expanded, onToggle }: HeaderProps) {
  const canToggle = expanded || lanes > cols.cap;
  return (
    <div
      className="sticky top-0 z-[1] flex h-7 shrink-0 items-center border-b border-line bg-white text-[12px] text-mute"
      style={{ minWidth: expanded ? cols.minWidth : undefined }}
    >
      <div
        className="flex shrink-0 items-center gap-1 overflow-hidden pl-1"
        style={{ width: cols.graph }}
      >
        <span className="truncate">Graph</span>
        {canToggle ? (
          <button
            type="button"
            onClick={onToggle}
            aria-label={expanded ? "Fit graph" : "Show all lanes"}
            title={expanded ? "Fit graph" : `Show all lanes (${lanes})`}
            className="flex h-5 w-5 shrink-0 items-center justify-center rounded text-acc hover:bg-[#eef3fc]"
          >
            {expanded ? <ChevronsRightLeft size={13} /> : <ChevronsLeftRight size={13} />}
          </button>
        ) : null}
      </div>
      <div className="min-w-0 flex-1 px-4">Message</div>
      {cols.refs ? (
        <div className="shrink-0 px-2" style={{ width: cols.refs }}>
          Refs
        </div>
      ) : null}
      {cols.author ? (
        <div className="shrink-0 px-2" style={{ width: AUTHOR }}>
          Author
        </div>
      ) : null}
      <div className="shrink-0 px-2" style={{ width: DATE }}>
        Date
      </div>
      {cols.hash ? (
        <div className="shrink-0 px-3" style={{ width: HASH }}>
          Hash
        </div>
      ) : null}
    </div>
  );
}

type RowProps = {
  c: Commit;
  cols: Columns;
  rows: GraphRows;
  index: number;
  lanes: number;
  labels: readonly Label[] | undefined;
};

function CommitRowImpl({ c, cols, rows, index, lanes, labels }: RowProps) {
  return (
    <>
      <div className="shrink-0 overflow-hidden" style={{ width: cols.graph }}>
        <GraphCell rows={rows} index={index} lanes={lanes} />
      </div>
      <div
        className={`min-w-0 flex-1 truncate px-4 ${c.parents.length > 1 ? "text-[#4b5563]" : ""}`}
        title={c.subject}
      >
        {c.subject}
      </div>
      {cols.refs ? (
        <div className="shrink-0 px-2" style={{ width: cols.refs }}>
          {labels ? <RefBadges labels={labels} max={cols.refs >= REFS ? 3 : 2} /> : null}
        </div>
      ) : null}
      {cols.author ? (
        <div
          className="shrink-0 truncate px-2 text-mute"
          style={{ width: AUTHOR }}
          title={c.author}
        >
          {c.author}
        </div>
      ) : null}
      <div
        className="shrink-0 truncate px-2 text-mute"
        style={{ width: DATE }}
        title={fullDate(c.time)}
      >
        {shortDate(c.time)}
      </div>
      {cols.hash ? (
        <div
          className="shrink-0 px-3 font-mono text-[12px] text-mute"
          style={{ width: HASH }}
          title={c.oid}
        >
          {c.oid.slice(0, 7)}
        </div>
      ) : null}
    </>
  );
}

// The table re-renders on every scroll event; rows that stay visible keep their output.
const CommitRow = memo(CommitRowImpl);

function Skeleton() {
  return (
    <div aria-label="Loading history">
      {Array.from({ length: 16 }, (_, i) => (
        <div key={i} className="flex h-7 items-center gap-4 border-b border-[#f3f3f5] px-4">
          <div
            className="h-2.5 animate-pulse rounded bg-[#ececef]"
            style={{ width: `${30 + ((i * 37) % 35)}%` }}
          />
          <div className="ml-auto h-2.5 w-16 rounded bg-[#f0f0f2]" />
        </div>
      ))}
    </div>
  );
}

export default function CommitTable({ store, onOpen }: Props) {
  const selected = useStore(store, (s) => s.selected);
  const refs = useStore(store, (s) => s.refs);
  const head = useStore(store, (s) => s.head);
  const list = useStore(store, (s) => s.list);
  const rows = useStore(store, (s) => s.count);
  const commitsSession = useStore(store, (s) => s.commitsSession);
  const done = useStore(store, (s) => s.done);
  const loading = useStore(store, (s) => s.loadingCommits);
  const loadingMore = useStore(store, (s) => s.loadingMore);
  const error = useStore(store, (s) => s.error);
  const emptyText = useStore(store, (s) => s.emptyText);
  const notice = useStore(store, (s) => s.notice);
  const shallow = useStore(store, (s) => s.shallow);
  const expanded = useStore(store, (s) => s.allLanes);
  const selection = useStore(store, (s) => s.selection);
  const low = useStore(store, rangeLow);
  const high = useStore(store, rangeHigh);
  const {
    retry,
    loadMore,
    dismissNotice,
    toggleAllLanes,
    selectAt,
    extendAt,
    reportFirstVisible,
    reportPageRows,
  } = store.getState();
  const selectedOid = selection?.commit.oid;

  const scroller = useRef<HTMLDivElement>(null);
  const [scrollBox, measureScroller] = useMeasured();
  const [sectionBox, setSectionEl] = useMeasured();
  const setScroller = useCallback(
    (el: HTMLDivElement | null) => {
      scroller.current = el;
      measureScroller(el);
    },
    [measureScroller],
  );
  const tableWidth = scrollBox.el ? scrollBox.width : sectionBox.width;
  // `state.width` only grows within a list; `rows` re-renders the table on each page.
  const lanes = Math.max(1, list.state.width);
  const cols = useMemo(
    () => columnsFor(tableWidth, lanes, expanded),
    [tableWidth, lanes, expanded],
  );
  const shown = Math.min(lanes, cols.cap);
  const labels = useMemo(() => refsAt(refs, head), [refs, head]);
  const footer = done || loadingMore || error ? 1 : 0;
  const count = rows + footer;
  // TanStack Virtual returns functions that the React Compiler cannot memoize; this component
  // re-renders on every scroll event anyway.
  // eslint-disable-next-line react-hooks/incompatible-library
  const virtualizer = useVirtualizer({
    count,
    getScrollElement: () => scroller.current,
    estimateSize: (i) => (i < rows ? ROW : FOOTER),
    overscan: 20,
    initialRect: { width: 800, height: 600 },
  });
  const items = virtualizer.getVirtualItems();
  const last = items.length ? items[items.length - 1].index : -1;

  useEffect(() => {
    if (rows > 0 && last >= rows - LOAD_AHEAD) void loadMore();
  }, [last, rows, commitsSession, loadMore]);

  useEffect(() => {
    if (scroller.current) scroller.current.scrollTop = 0;
  }, [commitsSession]);

  const scrollTop = virtualizer.scrollOffset ?? 0;
  useEffect(() => {
    reportFirstVisible(Math.min(Math.ceil(scrollTop / ROW), Math.max(0, rows - 1)));
  }, [scrollTop, rows, reportFirstVisible]);

  // One page for Page Up / Page Down: the rows below the sticky header, less one, at least one.
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const report = () =>
      reportPageRows(Math.max(1, Math.floor((el.clientHeight - HEADER) / ROW) - 1));
    report();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(report);
    ro.observe(el);
    return () => ro.disconnect();
  }, [reportPageRows, rows]);

  // A new selection scrolls its row into view (a click on a visible row does not scroll).
  useEffect(() => {
    const el = scroller.current;
    if (!el || !selection) return;
    const index = list.indexOf(selection.commit.oid, selection.index);
    if (index < 0) return;
    const to = scrollFor(index, el.scrollTop, el.clientHeight);
    if (to !== null) el.scrollTop = to;
    // Only a new selection scrolls; a page load or a scroll does not.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selection]);

  useDevAutoScroll(scroller, rows, done);

  const headBranch = head.kind === "branch" ? `refs/heads/${head.name}` : null;
  const checkedOut =
    selected !== null &&
    (selected === headBranch || (selected === HEAD_REV && head.kind === "detached"));
  const name =
    selected === null
      ? ""
      : selected === HEAD_REV
        ? "HEAD"
        : (refs.find((r) => r.full === selected)?.name ??
          selected.replace(/^refs\/(heads|remotes|tags)\//, ""));
  const showCount = rows > 0 || (done && !emptyText);

  let body;
  if (emptyText) {
    body = <div className="flex flex-1 items-center justify-center text-mute">{emptyText}</div>;
  } else if (error && rows === 0) {
    body = (
      <div className="flex flex-1 flex-col items-center justify-center text-center" role="alert">
        <div className="max-w-[420px] text-delfg">{error.message}</div>
        <button type="button" onClick={() => void retry()} className="mt-1 text-acc">
          Retry
        </button>
      </div>
    );
  } else if (loading && rows === 0) {
    body = (
      <div className="min-h-0 flex-1 overflow-hidden">
        <Header cols={cols} lanes={lanes} expanded={expanded} onToggle={toggleAllLanes} />
        <Skeleton />
      </div>
    );
  } else {
    body = (
      <div ref={setScroller} className="min-h-0 flex-1 overflow-auto" data-testid="commit-scroller">
        <Header cols={cols} lanes={lanes} expanded={expanded} onToggle={toggleAllLanes} />
        <div
          className="relative"
          style={{
            height: virtualizer.getTotalSize(),
            minWidth: expanded ? cols.minWidth : undefined,
          }}
        >
          {items.map((item) => {
            const c = list.commitAt(item.index);
            const style = { transform: `translateY(${item.start}px)` };
            if (c) {
              const on = c.oid === selectedOid || (item.index >= low && item.index <= high);
              return (
                <div
                  key={c.oid}
                  style={style}
                  role="row"
                  aria-selected={on}
                  onMouseDown={(e) => {
                    if (e.shiftKey) e.preventDefault();
                  }}
                  onClick={(e) => (e.shiftKey ? extendAt(item.index) : selectAt(item.index))}
                  onDoubleClick={onOpen ? () => onOpen(c) : undefined}
                  className={`absolute top-0 left-0 flex h-7 w-full cursor-default items-center border-b border-[#f3f3f5] ${on ? "bg-sel" : "hover:bg-[#f6f8fc]"}`}
                >
                  <CommitRow
                    c={c}
                    cols={cols}
                    rows={list.rows}
                    index={item.index}
                    lanes={shown}
                    labels={labels.get(c.oid)}
                  />
                </div>
              );
            }
            return (
              <div
                key="footer"
                style={style}
                className="absolute top-0 left-0 flex h-12 w-full items-center justify-center text-[12px] text-[#9aa0a8]"
              >
                {error ? (
                  <span className="text-delfg" role="alert">
                    {error.message}{" "}
                    <button type="button" onClick={() => void retry()} className="text-acc">
                      Retry
                    </button>
                  </span>
                ) : done ? (
                  shallow ? (
                    "End of available history (shallow clone)"
                  ) : (
                    "Start of history"
                  )
                ) : (
                  "Loading…"
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <section ref={setSectionEl} className="flex min-h-0 min-w-0 flex-1 flex-col">
      <div className="flex h-[46px] shrink-0 items-center gap-2 border-b border-line px-4">
        <h2 className="truncate text-[15px] font-semibold">{name}</h2>
        <span className="text-mute">Commit history</span>
        {checkedOut ? (
          <span className="ml-1 inline-flex h-[18px] items-center rounded bg-[#e9f6ee] px-1.5 text-[11px] text-[#1f7a46]">
            checked out
          </span>
        ) : selected !== null ? (
          <span
            className="ml-1 text-[11px] text-mute"
            title="Browsing a branch does not change your working tree"
          >
            browse only
          </span>
        ) : null}
        {showCount ? (
          <span className="ml-auto text-[12px] text-mute">
            {rows.toLocaleString("en-US")}
            {done ? "" : "+"} commits
          </span>
        ) : null}
      </div>
      {notice ? (
        <div className="flex shrink-0 items-center gap-2 border-b border-[#f1e1b8] bg-[#fff8e6] px-4 py-1.5 text-[12.5px] text-[#7a5a12]">
          <TriangleAlert size={14} strokeWidth={1.75} className="shrink-0" />
          <span className="flex-1">{notice}</span>
          <button
            type="button"
            onClick={dismissNotice}
            title="Dismiss"
            className="flex h-5 w-5 items-center justify-center rounded hover:bg-[#f7ecd0]"
          >
            <X size={12} />
          </button>
        </div>
      ) : null}
      {body}
    </section>
  );
}
