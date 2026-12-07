import { useEffect, useRef } from "react";
import { useStore } from "zustand";
import { useVirtualizer } from "@tanstack/react-virtual";
import { TriangleAlert, X } from "lucide-react";
import { HEAD_REV, type HistoryStore } from "../../app/history";
import { fullDate, shortDate } from "../../services/format";
import type { Commit } from "../../services/types";
import { useDevAutoScroll } from "./devAutoScroll";

type Props = { store: HistoryStore };

const ROW = 28;
const FOOTER = 48;
const LOAD_AHEAD = 100;

function Columns() {
  return (
    <div className="sticky top-0 z-[1] flex h-7 shrink-0 items-center border-b border-line bg-white text-[12px] text-mute">
      <div className="min-w-0 flex-1 px-4">Message</div>
      <div className="w-[140px] shrink-0 px-2">Author</div>
      <div className="w-[112px] shrink-0 px-2">Date</div>
      <div className="w-[84px] shrink-0 px-3">Hash</div>
    </div>
  );
}

function CommitRow({ c }: { c: Commit }) {
  return (
    <>
      <div
        className={`min-w-0 flex-1 truncate px-4 ${c.parents.length > 1 ? "text-[#4b5563]" : ""}`}
        title={c.subject}
      >
        {c.subject}
      </div>
      <div className="w-[140px] shrink-0 truncate px-2 text-mute" title={c.author}>
        {c.author}
      </div>
      <div className="w-[112px] shrink-0 truncate px-2 text-mute" title={fullDate(c.time)}>
        {shortDate(c.time)}
      </div>
      <div className="w-[84px] shrink-0 px-3 font-mono text-[12px] text-mute" title={c.oid}>
        {c.oid.slice(0, 7)}
      </div>
    </>
  );
}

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

export default function CommitTable({ store }: Props) {
  const selected = useStore(store, (s) => s.selected);
  const refs = useStore(store, (s) => s.refs);
  const head = useStore(store, (s) => s.head);
  const commits = useStore(store, (s) => s.commits);
  const commitsSession = useStore(store, (s) => s.commitsSession);
  const done = useStore(store, (s) => s.done);
  const loading = useStore(store, (s) => s.loadingCommits);
  const loadingMore = useStore(store, (s) => s.loadingMore);
  const error = useStore(store, (s) => s.error);
  const emptyText = useStore(store, (s) => s.emptyText);
  const notice = useStore(store, (s) => s.notice);
  const { retry, loadMore, dismissNotice } = store.getState();

  const scroller = useRef<HTMLDivElement>(null);
  const footer = done || loadingMore || error ? 1 : 0;
  const count = commits.length + footer;
  // TanStack Virtual returns functions that the React Compiler cannot memoize; this component
  // re-renders on every scroll event anyway.
  // eslint-disable-next-line react-hooks/incompatible-library
  const virtualizer = useVirtualizer({
    count,
    getScrollElement: () => scroller.current,
    estimateSize: (i) => (i < commits.length ? ROW : FOOTER),
    overscan: 20,
    initialRect: { width: 800, height: 600 },
  });
  const items = virtualizer.getVirtualItems();
  const last = items.length ? items[items.length - 1].index : -1;

  useEffect(() => {
    if (commits.length > 0 && last >= commits.length - LOAD_AHEAD) void loadMore();
  }, [last, commits.length, commitsSession, loadMore]);

  useEffect(() => {
    if (scroller.current) scroller.current.scrollTop = 0;
  }, [commitsSession]);

  useDevAutoScroll(scroller, commits.length, done);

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
  const showCount = commits.length > 0 || (done && !emptyText);

  let body;
  if (emptyText) {
    body = <div className="flex flex-1 items-center justify-center text-mute">{emptyText}</div>;
  } else if (error && commits.length === 0) {
    body = (
      <div className="flex flex-1 flex-col items-center justify-center text-center" role="alert">
        <div className="max-w-[420px] text-delfg">{error.message}</div>
        <button type="button" onClick={() => void retry()} className="mt-1 text-acc">
          Retry
        </button>
      </div>
    );
  } else if (loading && commits.length === 0) {
    body = (
      <div className="min-h-0 flex-1 overflow-hidden">
        <Columns />
        <Skeleton />
      </div>
    );
  } else {
    body = (
      <div ref={scroller} className="min-h-0 flex-1 overflow-auto" data-testid="commit-scroller">
        <Columns />
        <div className="relative" style={{ height: virtualizer.getTotalSize() }}>
          {items.map((item) => {
            const c = commits[item.index];
            const style = { transform: `translateY(${item.start}px)` };
            if (c) {
              return (
                <div
                  key={c.oid}
                  style={style}
                  className="absolute top-0 left-0 flex h-7 w-full items-center border-b border-[#f3f3f5] hover:bg-[#f6f8fc]"
                >
                  <CommitRow c={c} />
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
                  "Start of history"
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
    <section className="flex min-h-0 min-w-0 flex-1 flex-col">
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
            {commits.length.toLocaleString("en-US")}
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
