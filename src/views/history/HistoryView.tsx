import { useHistoryStore } from "../../app/historyMount";
import type { RepositoryInfo } from "../../services/types";
import BranchExplorer from "./BranchExplorer";
import CommitTable from "./CommitTable";
import { useHistoryKeys } from "./useHistoryKeys";

type Props = { repository: RepositoryInfo; openedId: number };

export default function HistoryView({ repository, openedId }: Props) {
  const store = useHistoryStore(repository, openedId);
  useHistoryKeys(store);
  return (
    <div className="flex min-h-0 flex-1">
      {store ? (
        <>
          <BranchExplorer store={store} />
          <CommitTable store={store} />
        </>
      ) : (
        <aside className="w-[240px] shrink-0 border-r border-line bg-side" />
      )}
    </div>
  );
}
