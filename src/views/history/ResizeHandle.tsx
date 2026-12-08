import { useRef } from "react";

type Props = {
  width: number;
  clamp: (width: number) => number;
  onResize: (width: number) => void;
  // Called once on pointer up with the last width (the drag is saved then, not on each move).
  onEnd?: (width: number) => void;
  // "left": the handle is on the panel's left edge (the drawer), dragging left makes it wider;
  // "right": on the panel's right edge (a sidebar), dragging right makes it wider.
  side?: "left" | "right";
  label?: string;
};

// The 4 px handle between two panels.
export default function ResizeHandle({
  width,
  clamp,
  onResize,
  onEnd,
  side = "left",
  label = "Resize details",
}: Props) {
  const drag = useRef<{ x: number; width: number; last: number } | null>(null);
  const end = () => {
    const d = drag.current;
    drag.current = null;
    if (d && d.last !== d.width) onEnd?.(d.last);
  };
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      className={`z-10 w-[4px] shrink-0 cursor-col-resize hover:bg-[#2f6fdb33] ${
        side === "left" ? "-mr-[2px]" : "-ml-[2px]"
      }`}
      onPointerDown={(e) => {
        e.preventDefault();
        drag.current = { x: e.clientX, width, last: width };
        e.currentTarget.setPointerCapture?.(e.pointerId);
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d) return;
        const dx = e.clientX - d.x;
        d.last = clamp(side === "left" ? d.width - dx : d.width + dx);
        onResize(d.last);
      }}
      onPointerUp={(e) => {
        end();
        e.currentTarget.releasePointerCapture?.(e.pointerId);
      }}
      onPointerCancel={end}
    />
  );
}
