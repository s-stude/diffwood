import { RefreshCw } from "lucide-react";
import { useStore } from "zustand";
import type { HistoryStore } from "../app/history";

const className =
  "mr-3 flex h-7 w-7 items-center justify-center rounded-md text-mute hover:bg-[#ececef] disabled:opacity-40 disabled:hover:bg-transparent";

function Disabled() {
  return (
    <button type="button" disabled title="Refresh (⌘R)" className={className}>
      <RefreshCw size={15} strokeWidth={1.75} />
    </button>
  );
}

function Active({ store }: { store: HistoryStore }) {
  const loadingRefs = useStore(store, (s) => s.loadingRefs);
  return (
    <button
      type="button"
      disabled={loadingRefs}
      onClick={() => void store.getState().refresh()}
      title="Refresh (⌘R)"
      className={className}
    >
      <RefreshCw size={15} strokeWidth={1.75} className={loadingRefs ? "animate-spin" : ""} />
    </button>
  );
}

// Enabled while a history store is live and does not load its refs.
export default function RefreshButton({ store }: { store: HistoryStore | null }) {
  return store ? <Active store={store} /> : <Disabled />;
}
