import { useRef } from "react";

type Props = { width: number; clamp: (width: number) => number; onResize: (width: number) => void };

// The 4 px handle on the drawer's left edge: dragging left makes the drawer wider.
export default function ResizeHandle({ width, clamp, onResize }: Props) {
  const drag = useRef<{ x: number; width: number } | null>(null);
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize details"
      className="z-10 -mr-[2px] w-[4px] shrink-0 cursor-col-resize hover:bg-[#2f6fdb33]"
      onPointerDown={(e) => {
        e.preventDefault();
        drag.current = { x: e.clientX, width };
        e.currentTarget.setPointerCapture?.(e.pointerId);
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (d) onResize(clamp(d.width - (e.clientX - d.x)));
      }}
      onPointerUp={(e) => {
        drag.current = null;
        e.currentTarget.releasePointerCapture?.(e.pointerId);
      }}
      onPointerCancel={() => {
        drag.current = null;
      }}
    />
  );
}
