import { RefreshCw, TriangleAlert, X } from "lucide-react";
import RepositorySelector from "../components/RepositorySelector";
import TabBar from "../components/TabBar";
import TitleBar from "../components/TitleBar";
import { displayPath } from "../services/paths";
import type { RepositoryInfo } from "../services/types";
import HistoryView from "../views/history/HistoryView";
import { useApp } from "./store";

type Props = { repository: RepositoryInfo };

export default function AppShell({ repository }: Props) {
  const home = useApp((s) => s.home);
  const openedId = useApp((s) => s.openedId);
  const switchError = useApp((s) => s.switchError);
  const busy = useApp((s) => s.busy);
  const chooseAndOpen = useApp((s) => s.chooseAndOpen);
  const dismissSwitchError = useApp((s) => s.dismissSwitchError);
  const recent = useApp((s) => s.recent);
  const openPath = useApp((s) => s.openPath);
  const clearRecentRepositories = useApp((s) => s.clearRecentRepositories);
  const path = displayPath(repository.root, home);

  return (
    <div className="flex h-full flex-col">
      <TitleBar>
        <RepositorySelector
          current={{ root: repository.root, label: path }}
          recent={recent.map((root) => ({ root, label: displayPath(root, home) }))}
          busy={busy}
          onOpenAnother={() => void chooseAndOpen()}
          onOpenRecent={(root) => void openPath(root)}
          onClearRecent={() => void clearRecentRepositories()}
        />
        <div data-tauri-drag-region className="h-full flex-1" />
        <button
          type="button"
          disabled
          title="Refresh (⌘R) — available with branch history"
          className="mr-3 flex h-7 w-7 items-center justify-center rounded-md text-mute disabled:opacity-40"
        >
          <RefreshCw size={15} strokeWidth={1.75} />
        </button>
      </TitleBar>
      {switchError ? (
        <div
          role="alert"
          className="flex shrink-0 items-start gap-2 border-b border-[#f3caca] bg-delbg px-3 py-1.5 text-[12.5px] text-delfg"
        >
          <TriangleAlert size={14} strokeWidth={1.75} className="mt-[2px] shrink-0" />
          <span className="flex-1 select-text">{switchError.message}</span>
          <button
            type="button"
            onClick={dismissSwitchError}
            title="Dismiss"
            className="flex h-5 w-5 items-center justify-center rounded hover:bg-[#f7d6d6]"
          >
            <X size={12} />
          </button>
        </div>
      ) : null}
      <TabBar />
      {/* key: a successful open (also of the same root) makes a new view and history store */}
      <HistoryView
        key={`${repository.root}#${openedId}`}
        repository={repository}
        openedId={openedId}
      />
    </div>
  );
}
