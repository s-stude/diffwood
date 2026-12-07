import { History } from "lucide-react";

export default function TabBar() {
  return (
    <div className="flex h-[33px] shrink-0 items-stretch border-b border-line bg-[#f3f3f5]">
      <div
        role="tab"
        aria-selected="true"
        title="History (⌘1)"
        className="relative flex items-center gap-1.5 border-r border-line bg-win pr-4 pl-3 font-medium"
      >
        <span className="absolute inset-x-0 top-0 h-[2px] bg-acc" />
        <span className="absolute inset-x-0 -bottom-px h-px bg-win" />
        <History size={13} strokeWidth={1.75} />
        <span>History</span>
      </div>
    </div>
  );
}
