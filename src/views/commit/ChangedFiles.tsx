import { useStore } from "zustand";
import { Search } from "lucide-react";
import type { DetailsStore } from "../../app/details";
import { tabBase, type CommitTab, type TabsStore } from "../../app/tabs";
import type { CommitDetails } from "../../services/types";
import FileTree from "../../components/FileTree";
import { LOADING_DELAY, useDelayed } from "../../components/useDelayed";
import { messageBody, shortDate } from "../../services/format";

// `mine`: the details of this tab with its own base (full comparison key), or null.
type Props = {
  tab: CommitTab;
  tabs: TabsStore;
  details: DetailsStore;
  mine: CommitDetails | null;
  width: number;
};

function Notice({ children, tone = "mute" }: { children: string; tone?: "mute" | "warn" }) {
  const cls =
    tone === "warn"
      ? "border-[#f1e1b8] bg-[#fff8e6] text-[#7a5a12]"
      : "border-[#f0f0f2] bg-[#fafafb] text-mute";
  return <div className={`border-y px-3 py-1.5 text-[11.5px] ${cls}`}>{children}</div>;
}

// The files sidebar of the commit tab (mock `filesSidebarHtml()`).
export default function ChangedFiles({ tab, tabs, details, mine, width }: Props) {
  const error = useStore(details, (s) => s.error);
  const loading = useStore(details, (s) => s.loading);
  const showLoading = useDelayed(loading, LOADING_DELAY);
  const { selectFile, setFilter, toggleFolder } = tabs.getState();
  const c = tab.commit;
  const base = tabBase(tab);
  const more = mine ? messageBody(mine.message) : "";
  const count = mine && !mine.boundary ? ` (${mine.totalFiles.toLocaleString("en-US")})` : "";

  let body;
  if (mine?.boundary) {
    body = (
      <Notice tone="warn">
        The parent commit is not in this shallow clone, so the changes are not known.
      </Notice>
    );
  } else if (mine && mine.files.length === 0) {
    body = <div className="px-3 py-3 text-mute">No changed files</div>;
  } else if (mine) {
    body = (
      <FileTree
        files={mine.files}
        collapsed={tab.collapsed}
        onToggle={toggleFolder}
        selected={tab.fileKey}
        onSelect={selectFile}
        filter={tab.filter}
      />
    );
  } else if (error?.code === "range_invalid") {
    body = <Notice tone="warn">{error.message}</Notice>;
  } else if (error) {
    body = (
      <div className="px-3 py-3" role="alert">
        <div className="text-delfg">{error.message}</div>
        <button type="button" onClick={() => details.getState().retry()} className="mt-1 text-acc">
          Retry
        </button>
      </div>
    );
  } else if (showLoading) {
    body = <div className="px-3 py-3 text-mute">Loading…</div>;
  }

  return (
    <aside
      className="flex shrink-0 flex-col border-r border-line bg-side"
      style={{ width }}
      aria-label="Changed files"
    >
      <div className="shrink-0 px-3 pt-3 pb-2">
        <div className="text-[11px] font-semibold text-mute">Changed files{count}</div>
        <div className="mt-1 max-h-[30vh] overflow-y-auto" data-testid="tab-message">
          <div className="font-medium break-words select-text">
            {tab.range ? `${tab.range.commits.length} commits` : c.subject}
          </div>
          {more && !tab.range ? (
            <p className="mt-1 text-[12px] leading-[17px] break-words whitespace-pre-wrap text-[#4b5563] select-text">
              {more}
            </p>
          ) : null}
        </div>
        <div className="truncate text-[11.5px] text-mute">
          {tab.range ? (
            <span className="font-mono" title={`${tab.range.oldest} – ${c.oid}`}>
              {`${tab.range.oldest.slice(0, 7)} – ${c.oid.slice(0, 7)} (both included)`}
            </span>
          ) : (
            <>
              <span className="font-mono" title={c.oid}>
                {c.oid.slice(0, 7)}
              </span>{" "}
              · {c.author} · {shortDate(c.time)}
            </>
          )}
        </div>
        <label className="mt-2.5 flex h-[26px] items-center gap-1.5 rounded-md border border-line bg-white px-2 focus-within:border-acc focus-within:ring-2 focus-within:ring-[#2f6fdb33]">
          <Search size={13} className="shrink-0 text-mute" />
          <input
            value={tab.filter}
            onChange={(e) => setFilter(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") e.currentTarget.blur();
            }}
            placeholder="Filter files"
            aria-label="Filter files"
            className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-[#9aa0a8]"
          />
        </label>
      </div>
      {tab.range ? (
        // Only validated details name the base: a shallow boundary also has no parents.
        mine ? (
          <Notice>
            {base === null
              ? "Compared with the empty tree: the oldest selected commit is a root commit"
              : `Compared with ${base.slice(0, 7)}, the first parent of the oldest selected commit`}
          </Notice>
        ) : null
      ) : c.parents.length > 1 ? (
        <Notice>
          {tab.parent === 0
            ? `Compared with first parent ${c.parents[0].slice(0, 7)}`
            : `Compared with parent ${tab.parent + 1} ${c.parents[tab.parent].slice(0, 7)}`}
        </Notice>
      ) : null}
      {mine?.notes.includes("renames_skipped") ? (
        <Notice tone="warn">
          Rename detection was skipped: too many files (diff.renameLimit).
        </Notice>
      ) : null}
      {mine?.notes.includes("lines_unavailable") ? (
        <Notice>
          Line counts are not shown and only exact renames are found: file contents are not in this
          partial clone.
        </Notice>
      ) : null}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden pb-1">{body}</div>
    </aside>
  );
}
