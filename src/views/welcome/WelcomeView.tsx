import { Folder, GitBranch, TriangleAlert } from "lucide-react";
import TitleBar from "../../components/TitleBar";
import { PRODUCT_NAME } from "../../app/product";

type Props = {
  error?: string | null;
  busy?: boolean;
  recent?: { root: string; label: string }[];
  onChoose: () => void;
  onOpenRecent?: (root: string) => void;
};

export default function WelcomeView({
  error,
  busy = false,
  recent = [],
  onChoose,
  onOpenRecent,
}: Props) {
  return (
    <div className="flex h-full flex-col">
      <TitleBar title={PRODUCT_NAME} />
      <main className="flex flex-1 flex-col items-center justify-center pb-16 text-center">
        <GitBranch size={44} strokeWidth={1.75} className="mb-4 text-[#7b8190]" />
        <h1 className="text-[22px] font-semibold tracking-[-0.01em]">Open a repository</h1>
        <p className="mt-1.5 text-mute">Select a local Git repository to explore its history.</p>
        <button
          type="button"
          onClick={onChoose}
          disabled={busy}
          className="mt-6 h-8 rounded-md bg-[#2b2f36] px-6 font-medium text-white shadow-sm enabled:hover:bg-[#1f2329] disabled:opacity-50"
        >
          Choose folder…
        </button>
        <div className="mt-3 text-[11px] text-[#9aa0a8]">⌘ O</div>
        {error ? (
          <p
            role="alert"
            className="mt-5 flex max-w-[420px] items-start gap-2 text-left text-[12.5px] text-delfg select-text"
          >
            <TriangleAlert size={15} strokeWidth={1.75} className="mt-[1px] shrink-0" />
            <span>{error}</span>
          </p>
        ) : null}
        {recent.length > 0 ? (
          <div className="mt-8 w-[360px] text-left">
            <div className="mb-1.5 px-2 text-[11px] font-medium text-mute">Recent repositories</div>
            {recent.map((r) => (
              <button
                key={r.root}
                type="button"
                disabled={busy}
                title={r.root}
                onClick={() => onOpenRecent?.(r.root)}
                className="flex h-7 w-full items-center gap-2 rounded-md px-2 text-left hover:bg-[#f0f1f3]"
              >
                <Folder size={14} strokeWidth={1.75} className="shrink-0 text-mute" />
                <span className="truncate">{r.label}</span>
              </button>
            ))}
          </div>
        ) : null}
      </main>
    </div>
  );
}
