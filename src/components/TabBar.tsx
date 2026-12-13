import { useEffect, useRef } from "react";
import { useStore } from "zustand";
import { GitCommitHorizontal, GitCompare, GitMerge, History, X } from "lucide-react";
import type { TabsStore } from "../app/tabs";

type TabProps = {
  ref?: React.Ref<HTMLDivElement>;
  on: boolean;
  title: string;
  onActivate: () => void;
  onMiddleClick?: () => void;
  children: React.ReactNode;
  wide?: boolean;
};

// A middle click is a middle-button press and release on the same tab. `auxclick` is not used:
// macOS 13.3 WebKit does not send it (docs/plans/completed/backlog-cleanup.md, Design → Middle-click).
function Tab({ ref, on, title, onActivate, onMiddleClick, children, wide }: TabProps) {
  const middle = useRef(false);
  return (
    <div
      ref={ref}
      role="tab"
      aria-selected={on}
      title={title}
      onClick={onActivate}
      onMouseDown={(e) => {
        if (e.button !== 1) return;
        e.preventDefault();
        middle.current = true;
      }}
      onMouseUp={(e) => {
        if (e.button !== 1) return;
        const pressed = middle.current;
        middle.current = false;
        if (pressed) onMiddleClick?.();
      }}
      onMouseLeave={() => {
        middle.current = false;
      }}
      className={`group relative flex shrink-0 cursor-default items-center gap-1.5 border-r border-line pl-3 ${wide ? "pr-4" : "pr-1.5"} ${on ? "bg-win font-medium text-ink" : "text-mute hover:bg-[#ececef]"}`}
    >
      {on ? (
        <>
          <span className="absolute inset-x-0 top-0 h-[2px] bg-acc" />
          <span className="absolute inset-x-0 -bottom-px h-px bg-win" />
        </>
      ) : null}
      {children}
    </div>
  );
}

function CommitTabItem({ id, tabs }: { id: string; tabs: TabsStore }) {
  const tab = useStore(tabs, (s) => s.tabs.get(id));
  const on = useStore(tabs, (s) => s.active === id);
  const notice = useStore(tabs, (s) => s.notice !== null);
  const ref = useRef<HTMLDivElement>(null);
  // The notice makes the strip narrower, so the active tab is scrolled into view again.
  useEffect(() => {
    if (on) ref.current?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  }, [on, notice]);
  if (!tab) return null;
  const { activate, close } = tabs.getState();
  return (
    <Tab
      ref={ref}
      on={on}
      title={
        tab.range
          ? `${tab.range.oldest.slice(0, 7)} – ${tab.commit.oid.slice(0, 7)} (both included)`
          : tab.commit.subject
      }
      onActivate={() => activate(id)}
      onMiddleClick={() => close(id)}
    >
      {tab.range ? (
        <GitCompare size={13} strokeWidth={1.75} className="shrink-0" />
      ) : tab.commit.parents.length > 1 ? (
        <GitMerge size={13} strokeWidth={1.75} className="shrink-0" />
      ) : (
        <GitCommitHorizontal size={13} strokeWidth={1.75} className="shrink-0" />
      )}
      {tab.range ? (
        <>
          <span>{`${tab.range.commits.length} commits`}</span>
          <span className="font-mono text-[12px] font-normal text-mute">
            {`${tab.range.oldest.slice(0, 7)} – ${tab.commit.oid.slice(0, 7)}`}
          </span>
        </>
      ) : (
        <>
          <span className="font-mono text-[12px]">{tab.commit.oid.slice(0, 7)}</span>
          <span className="max-w-[160px] truncate font-normal text-mute">{tab.commit.subject}</span>
        </>
      )}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          close(id);
        }}
        title="Close tab (⌘W)"
        aria-label="Close tab"
        className={`ml-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded hover:bg-[#e2e3e6] ${on ? "text-mute" : "text-transparent group-hover:text-mute"}`}
      >
        <X size={12} />
      </button>
    </Tab>
  );
}

function CommitTabs({ tabs }: { tabs: TabsStore }) {
  const history = useStore(tabs, (s) => s.active === "history");
  const notice = useStore(tabs, (s) => s.notice !== null);
  const historyRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (history) historyRef.current?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  }, [history, notice]);
  const order = useStore(tabs, (s) => s.order);
  const activate = tabs.getState().activate;
  return (
    <>
      <Tab
        ref={historyRef}
        on={history}
        title="History"
        onActivate={() => activate("history")}
        wide
      >
        <History size={13} strokeWidth={1.75} />
        <span>History</span>
      </Tab>
      {order.map((id) => (
        <CommitTabItem key={id} id={id} tabs={tabs} />
      ))}
    </>
  );
}

function LimitNotice({ tabs }: { tabs: TabsStore }) {
  const notice = useStore(tabs, (s) => s.notice);
  if (!notice) return null;
  return (
    <div
      role="status"
      className="flex shrink-0 items-center gap-1 border-l border-line bg-[#fff8e6] pr-1 pl-3 text-[11.5px] whitespace-nowrap text-[#7a5a12]"
    >
      {notice}
      <button
        type="button"
        onClick={() => tabs.getState().dismissNotice()}
        title="Dismiss"
        aria-label="Dismiss"
        className="flex h-5 w-5 items-center justify-center rounded hover:bg-[#f1e1b8]"
      >
        <X size={12} />
      </button>
    </div>
  );
}

export default function TabBar({ tabs }: { tabs: TabsStore | null }) {
  return (
    <div className="flex h-[33px] shrink-0 items-stretch border-b border-line bg-[#f3f3f5]">
      <div
        role="tablist"
        className="gv-no-scrollbar flex min-w-0 flex-1 items-stretch overflow-x-auto overflow-y-hidden"
      >
        {tabs ? (
          <CommitTabs tabs={tabs} />
        ) : (
          <Tab on title="History" onActivate={() => undefined} wide>
            <History size={13} strokeWidth={1.75} />
            <span>History</span>
          </Tab>
        )}
      </div>
      {tabs ? <LimitNotice tabs={tabs} /> : null}
    </div>
  );
}
