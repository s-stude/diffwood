import { useStore } from "zustand";
import { HEAD_REV, type HistoryStore } from "../../app/history";
import { useHistoryStore } from "../../app/historyMount";
import type { RepositoryInfo } from "../../services/types";
import BranchExplorer from "./BranchExplorer";

type Props = { repository: RepositoryInfo; openedId: number };

export default function HistoryView({ repository, openedId }: Props) {
  const store = useHistoryStore(repository, openedId);
  return (
    <div className="flex min-h-0 flex-1">
      {store ? (
        <>
          <BranchExplorer store={store} />
          <HistoryMain store={store} />
        </>
      ) : (
        <aside className="w-[240px] shrink-0 border-r border-line bg-side" />
      )}
    </div>
  );
}

function refLabel(selected: string | null, refs: { full: string; name: string }[]) {
  if (selected === null) return "";
  if (selected === HEAD_REV) return "HEAD";
  return refs.find((r) => r.full === selected)?.name ?? selected.replace(/^refs\/[^/]+\//, "");
}

function HistoryMain({ store }: { store: HistoryStore }) {
  const selected = useStore(store, (s) => s.selected);
  const refs = useStore(store, (s) => s.refs);
  const commits = useStore(store, (s) => s.commits);
  const done = useStore(store, (s) => s.done);
  const loading = useStore(store, (s) => s.loadingCommits);
  const error = useStore(store, (s) => s.error);
  const emptyText = useStore(store, (s) => s.emptyText);
  const { retry } = store.getState();

  return (
    <main className="flex min-w-0 flex-1 flex-col">
      <div className="flex h-[46px] shrink-0 items-center gap-2 border-b border-line px-4">
        <h2 className="truncate text-[15px] font-semibold">{refLabel(selected, refs)}</h2>
        <span className="ml-auto text-[12px] text-mute">
          {commits.length}
          {done ? "" : "+"} commits
        </span>
      </div>
      <div className="flex flex-1 flex-col items-center justify-center text-mute">
        {error ? (
          <>
            <div className="text-delfg">{error.message}</div>
            <button type="button" onClick={() => void retry()} className="mt-1 text-acc">
              Retry
            </button>
          </>
        ) : emptyText ? (
          emptyText
        ) : loading ? (
          "Loading history…"
        ) : (
          `${commits.length} commits loaded`
        )}
      </div>
    </main>
  );
}
