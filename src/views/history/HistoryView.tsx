import type { RepositoryInfo } from "../../services/types";

type Props = { repository: RepositoryInfo };

export default function HistoryView({ repository }: Props) {
  const head = repository.head;
  return (
    <div className="flex min-h-0 flex-1">
      <aside className="w-[240px] shrink-0 border-r border-line bg-side px-3 pt-3">
        <div className="text-[11px] font-semibold text-mute">Branches</div>
      </aside>
      <main className="flex flex-1 flex-col items-center justify-center text-center text-mute">
        <div className="text-[15px] font-semibold text-ink">{repository.name}</div>
        <div className="mt-1">
          {head.kind === "branch"
            ? `${head.name}${head.unborn ? " · no commits yet" : ""}`
            : `Detached HEAD at ${head.oid.slice(0, 7)}`}
        </div>
      </main>
    </div>
  );
}
