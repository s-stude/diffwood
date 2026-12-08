import { memo, useEffect, useMemo, useRef } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { ChevronDown, ChevronRight, Link, SquareTerminal } from "lucide-react";
import { fileTitle, visibleFileRows, type FileRow } from "../services/fileTree";
import type { ChangedFile, FileStatus } from "../services/types";

// The changed files tree of the drawer and of the commit tab. The selection is the caller's;
// a double-click calls `onOpen`. While `filter` is set, only matching files and their folders
// show, all open.
type Props = {
  files: readonly ChangedFile[];
  collapsed: ReadonlySet<string>;
  onToggle: (key: string) => void;
  selected: string | null;
  onSelect: (key: string) => void;
  onOpen?: (key: string) => void;
  filter?: string;
};

const ROW = 24;

const STATUS_CLS: Record<FileStatus, string> = {
  A: "text-addfg",
  M: "text-mod",
  D: "text-delfg",
  R: "text-acc",
  C: "text-acc",
  T: "text-mute",
};

function Counts({ f }: { f: ChangedFile }) {
  if (f.oldKind === "submodule" || f.newKind === "submodule") return <span>sub</span>;
  if (f.binary) return <span>bin</span>;
  if (f.additions === null || f.deletions === null) return null;
  return (
    <>
      {f.additions ? `+${f.additions}` : ""} {f.deletions ? `−${f.deletions}` : ""}
    </>
  );
}

function kindIcon(f: ChangedFile) {
  if (f.newKind === "symlink") return <Link size={11} className="shrink-0 text-mute" />;
  if (f.newKind === "exec" && f.oldKind !== "exec") {
    return <SquareTerminal size={11} className="shrink-0 text-mute" />;
  }
  return null;
}

type RowProps = {
  row: FileRow;
  selected: boolean;
  onToggle: (key: string) => void;
  onSelect: (key: string) => void;
  onOpen?: (key: string) => void;
};

function RowImpl({ row, selected, onToggle, onSelect, onOpen }: RowProps) {
  const pad = 10 + row.depth * 14;
  if (row.type === "folder") {
    return (
      <div
        role="treeitem"
        aria-expanded={!row.collapsed}
        onClick={() => onToggle(row.key)}
        title={row.name}
        className="flex h-6 cursor-default items-center gap-1 pr-2 text-[#3d4148] hover:bg-[#ececef]"
        style={{ paddingLeft: pad }}
      >
        {row.collapsed ? (
          <ChevronRight size={12} className="shrink-0 text-mute" />
        ) : (
          <ChevronDown size={12} className="shrink-0 text-mute" />
        )}
        <span className="truncate">{row.name}</span>
      </div>
    );
  }
  const f = row.file;
  return (
    <div
      role="treeitem"
      aria-selected={selected}
      onClick={() => onSelect(row.key)}
      onDoubleClick={onOpen ? () => onOpen(row.key) : undefined}
      title={fileTitle(f)}
      className={`mx-1.5 flex h-6 cursor-default items-center gap-2 rounded-[5px] pr-2 ${selected ? "bg-sel" : "hover:bg-[#ececef]"}`}
      style={{ paddingLeft: pad + 7 }}
    >
      <span className={`w-3 shrink-0 text-[11px] font-bold ${STATUS_CLS[f.status]}`}>
        {f.status}
      </span>
      <span
        className={`min-w-0 flex-1 truncate ${f.status === "D" ? "text-mute line-through" : ""}`}
      >
        {row.name}
      </span>
      {kindIcon(f)}
      <span className="shrink-0 text-[11px] text-[#9aa0a8] tabular-nums">
        <Counts f={f} />
      </span>
    </div>
  );
}

const Row = memo(RowImpl);

export default function FileTree({
  files,
  collapsed,
  onToggle,
  selected,
  onSelect,
  onOpen,
  filter = "",
}: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const rows = useMemo(() => visibleFileRows(files, collapsed, filter), [files, collapsed, filter]);
  // TanStack Virtual returns functions that the React Compiler cannot memoize.
  // eslint-disable-next-line react-hooks/incompatible-library
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scroller.current,
    estimateSize: () => ROW,
    overscan: 20,
    paddingStart: 6,
    paddingEnd: 6,
    initialRect: { width: 320, height: 400 },
  });
  const selectedIndex = rows.findIndex((r) => r.type === "file" && r.key === selected);
  useEffect(() => {
    if (selectedIndex >= 0) virtualizer.scrollToIndex(selectedIndex, { align: "auto" });
  }, [selectedIndex, virtualizer]);
  return (
    <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto" data-testid="file-tree">
      <div role="tree" className="relative" style={{ height: virtualizer.getTotalSize() }}>
        {virtualizer.getVirtualItems().map((item) => {
          const row = rows[item.index];
          const key = `${row.type === "folder" ? "d" : "f"}:${row.key}`;
          return (
            <div
              key={key}
              className="absolute top-0 left-0 w-full"
              style={{ transform: `translateY(${item.start}px)` }}
            >
              <Row
                row={row}
                selected={row.type === "file" && row.key === selected}
                onToggle={onToggle}
                onSelect={onSelect}
                onOpen={onOpen}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
