import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Folder, Plus } from "lucide-react";
import { isModalOpen } from "../app/modal";
import { splitPath } from "../services/paths";

// The parent path of a row: the start is cut at its end, the last folder keeps up to 70 % of the
// line and is cut at its start, so both ends stay visible whatever the characters' widths.
function ParentPath({ path }: { path: string }) {
  if (path === "/") {
    return (
      <span className="text-[11px] leading-[14px] text-mute" data-testid="parent-path">
        /
      </span>
    );
  }
  const { name: last, parent } = splitPath(path);
  const head = parent === "" ? "" : parent === "/" ? "/" : `${parent}/`;
  return (
    <span className="flex min-w-0 text-[11px] leading-[14px] text-mute" data-testid="parent-path">
      {head ? <span className="min-w-0 truncate">{head}</span> : null}
      <span className="max-w-[70%] shrink-0 truncate [direction:rtl]" data-testid="parent-tail">
        {`\u200e${last}\u200e`}
      </span>
    </span>
  );
}

type Props = {
  current: { root: string; label: string };
  recent: { root: string; label: string }[];
  busy?: boolean;
  onOpenAnother: () => void;
  onOpenRecent: (root: string) => void;
  onClearRecent: () => void;
};

export default function RepositorySelector({
  current,
  recent,
  busy = false,
  onOpenAnother,
  onOpenRecent,
  onClearRecent,
}: Props) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    // Capture phase and handled: Esc closes only the menu, not the commit drawer too.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || isModalOpen()) return;
      e.preventDefault();
      setOpen(false);
    };
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("mousedown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("mousedown", onDown);
    };
  }, [open]);

  const run = (action: () => void) => () => {
    setOpen(false);
    action();
  };

  return (
    <div ref={rootRef} className="relative ml-3 min-w-0">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        title={current.root}
        aria-label={current.label}
        className={`flex h-[26px] max-w-full min-w-0 items-center gap-1.5 rounded-md pr-1.5 pl-2 ${open ? "bg-[#e8e9ec]" : "hover:bg-[#eeeff1]"}`}
      >
        <Folder size={14} strokeWidth={1.75} className="shrink-0 text-mute" />
        <span className="truncate font-medium">{splitPath(current.label).name}</span>
        <ChevronDown size={13} strokeWidth={1.75} className="shrink-0 text-mute" />
      </button>
      {open ? (
        <div
          role="menu"
          className="absolute top-[calc(100%+4px)] left-0 z-30 w-[min(560px,calc(100vw-24px))] rounded-lg border border-line bg-win py-1.5 shadow-[0_12px_32px_-10px_rgba(0,0,0,.28)]"
        >
          <button
            type="button"
            role="menuitem"
            disabled={busy}
            onClick={run(onOpenAnother)}
            className="flex h-8 w-full items-center gap-2 px-3 text-left hover:bg-[#f0f1f3]"
          >
            <Plus size={14} strokeWidth={1.75} />
            <span className="flex-1 font-medium">Open another repository…</span>
            <span className="text-[11px] text-mute">⌘ O</span>
          </button>
          <div className="mx-2 my-1.5 h-px bg-line" />
          <div className="px-3 pt-0.5 pb-1 text-[11px] font-medium text-mute">
            Recent repositories
          </div>
          {recent.map((r) => {
            const isCurrent = r.root === current.root;
            const { name, parent } = splitPath(r.label);
            return (
              <button
                key={r.root}
                type="button"
                role="menuitemradio"
                aria-checked={isCurrent}
                disabled={busy}
                title={r.root}
                aria-label={r.label}
                onClick={run(() => {
                  if (!isCurrent) onOpenRecent(r.root);
                })}
                className={`mx-1.5 flex w-[calc(100%-12px)] items-center gap-2 rounded-md px-2 py-1 text-left ${isCurrent ? "bg-[#eef3fc]" : "hover:bg-[#f0f1f3]"}`}
              >
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-medium">{name}</span>
                  {parent ? <ParentPath path={parent} /> : null}
                </span>
                {isCurrent ? (
                  <Check size={14} strokeWidth={2} className="shrink-0 text-acc" />
                ) : null}
              </button>
            );
          })}
          <div className="mx-2 my-1.5 h-px bg-line" />
          <button
            type="button"
            role="menuitem"
            onClick={run(onClearRecent)}
            className="h-7 w-full px-3 text-left text-mute hover:bg-[#f0f1f3]"
          >
            Clear recent repositories
          </button>
        </div>
      ) : null}
    </div>
  );
}
