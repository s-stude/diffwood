import { ChevronDown, ChevronUp, WrapText } from "lucide-react";
import type { DiffMode } from "../../app/tabs";
import type { ChangedFile, FileStatus } from "../../services/types";

const STATUS_CLS: Record<FileStatus, string> = {
  A: "text-addfg",
  M: "text-mod",
  D: "text-delfg",
  R: "text-acc",
  C: "text-acc",
  T: "text-mute",
};

const STATUS_NAME: Record<FileStatus, string> = {
  A: "Added",
  M: "Modified",
  D: "Deleted",
  R: "Renamed",
  C: "Copied",
  T: "Type changed",
};

type Props = {
  file: ChangedFile;
  mode: DiffMode;
  onMode: (mode: DiffMode) => void;
  wrap: boolean;
  onWrap: (wrap: boolean) => void;
  // null: no current change yet ("– / N").
  change: number | null;
  changes: number;
  onPrevious: () => void;
  onNext: () => void;
};

// The diff header (mock `commitMainHtml()`): status, folder and name, old path, counts, the
// change counter, the word wrap toggle and the side by side / inline switch.
export default function DiffHeader({
  file,
  mode,
  onMode,
  wrap,
  onWrap,
  change,
  changes,
  onPrevious,
  onNext,
}: Props) {
  const slash = file.path.lastIndexOf("/");
  const dir = slash >= 0 ? file.path.slice(0, slash + 1) : "";
  const modeButton = (m: DiffMode, label: string) => (
    <button
      type="button"
      onClick={() => onMode(m)}
      aria-pressed={mode === m}
      className={`h-[22px] rounded-[5px] px-3 ${mode === m ? "bg-white font-medium shadow-sm" : "text-mute"}`}
    >
      {label}
    </button>
  );
  return (
    <div className="flex h-[46px] shrink-0 items-center gap-3 border-b border-line px-4">
      <span
        className={`text-[11px] font-bold ${STATUS_CLS[file.status]}`}
        title={STATUS_NAME[file.status]}
      >
        {file.status}
      </span>
      <div className="min-w-0 truncate" data-testid="diff-file" title={file.path}>
        <span className="text-mute">{dir}</span>
        <span className="font-semibold">{file.path.slice(dir.length)}</span>
        {file.oldPath !== undefined ? (
          <span className="text-[12px] text-mute"> ← {file.oldPath}</span>
        ) : null}
      </div>
      {file.additions !== null && file.deletions !== null ? (
        <span className="flex shrink-0 gap-1.5 tabular-nums">
          <span className="font-medium text-addfg">+{file.additions}</span>
          <span className="font-medium text-delfg">−{file.deletions}</span>
        </span>
      ) : null}
      <div className="flex-1" />
      <div className="flex shrink-0 items-center gap-0.5 text-mute">
        <button
          type="button"
          onClick={onPrevious}
          disabled={changes === 0 || change === 0}
          title="Previous change (⌥↑)"
          aria-label="Previous change"
          className="flex h-6 w-6 items-center justify-center rounded hover:bg-[#f0f1f3] disabled:opacity-40 disabled:hover:bg-transparent"
        >
          <ChevronUp size={14} />
        </button>
        <span
          className="w-[44px] text-center text-[12px] tabular-nums"
          data-testid="change-counter"
        >
          {changes === 0 ? 0 : change === null ? "–" : Math.min(change + 1, changes)} / {changes}
        </span>
        <button
          type="button"
          onClick={onNext}
          disabled={changes === 0 || change === changes - 1}
          title="Next change (⌥↓)"
          aria-label="Next change"
          className="flex h-6 w-6 items-center justify-center rounded hover:bg-[#f0f1f3] disabled:opacity-40 disabled:hover:bg-transparent"
        >
          <ChevronDown size={14} />
        </button>
      </div>
      <button
        type="button"
        onClick={() => onWrap(!wrap)}
        aria-pressed={wrap}
        title="Word wrap"
        className={`flex h-[26px] shrink-0 items-center gap-1 rounded-md px-2 text-[12px] ${wrap ? "bg-[#efeff1] font-medium" : "text-mute hover:bg-[#f0f1f3]"}`}
      >
        <WrapText size={14} />
        Wrap
      </button>
      <div className="flex shrink-0 rounded-md bg-[#efeff1] p-[2px] text-[12px]">
        {modeButton("split", "Side by side")}
        {modeButton("inline", "Inline")}
      </div>
    </div>
  );
}
