import { useStore } from "zustand";
import { GitCommitHorizontal, GitMerge, History, X } from "lucide-react";
import type { TabsStore } from "../app/tabs";

type TabProps = {
  on: boolean;
  title: string;
  onActivate: () => void;
  children: React.ReactNode;
  wide?: boolean;
};

function Tab({ on, title, onActivate, children, wide }: TabProps) {
  return (
    <div
      role="tab"
      aria-selected={on}
      title={title}
      onClick={onActivate}
      className={`group relative flex min-w-0 cursor-default items-center gap-1.5 border-r border-line pl-3 ${wide ? "pr-4" : "pr-1.5"} ${on ? "bg-win font-medium text-ink" : "text-mute hover:bg-[#ececef]"}`}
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

function CommitTabs({ tabs }: { tabs: TabsStore }) {
  const active = useStore(tabs, (s) => s.active);
  const tab = useStore(tabs, (s) => s.commit);
  const { activate, close } = tabs.getState();
  return (
    <>
      <Tab on={active === "history"} title="History" onActivate={() => activate("history")} wide>
        <History size={13} strokeWidth={1.75} />
        <span>History</span>
      </Tab>
      {tab ? (
        <Tab
          on={active === "commit"}
          title={tab.commit.subject}
          onActivate={() => activate("commit")}
        >
          {tab.commit.parents.length > 1 ? (
            <GitMerge size={13} strokeWidth={1.75} className="shrink-0" />
          ) : (
            <GitCommitHorizontal size={13} strokeWidth={1.75} className="shrink-0" />
          )}
          <span className="font-mono text-[12px]">{tab.commit.oid.slice(0, 7)}</span>
          <span className="max-w-[160px] truncate font-normal text-mute">{tab.commit.subject}</span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              close();
            }}
            title="Close tab"
            aria-label="Close tab"
            className={`ml-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded hover:bg-[#e2e3e6] ${active === "commit" ? "text-mute" : "text-transparent group-hover:text-mute"}`}
          >
            <X size={12} />
          </button>
        </Tab>
      ) : null}
    </>
  );
}

export default function TabBar({ tabs }: { tabs: TabsStore | null }) {
  return (
    <div
      role="tablist"
      className="flex h-[33px] shrink-0 items-stretch overflow-x-auto overflow-y-hidden border-b border-line bg-[#f3f3f5]"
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
  );
}
