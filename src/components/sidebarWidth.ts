import { useEffect, useState } from "react";
import { sidebarWidthFor } from "../app/preferences";
import { useApp } from "../app/store";

function useWindowWidth(): number {
  const [width, setWidth] = useState(() => window.innerWidth);
  useEffect(() => {
    const onResize = () => setWidth(window.innerWidth);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  return width;
}

// The one sidebar width of History and the commit tab (mock `--sb`), within its range and leaving
// the main area its minimum; `reserved` is the open drawer's width.
export function useSidebarWidth(reserved = 0): number {
  const saved = useApp((s) => s.preferences.sidebarWidth);
  return sidebarWidthFor(saved, useWindowWidth(), reserved);
}
