import { useEffect } from "react";
import type { HistoryStore } from "../../app/history";
import type { TabsStore } from "../../app/tabs";

function editable(t: EventTarget | null): t is HTMLElement {
  if (!(t instanceof HTMLElement)) return false;
  return t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName);
}

// ↑ ↓ move the commit selection, Esc closes the drawer (docs/plans/m4-details.md, Keyboard),
// Enter opens the selected commit in the commit tab (docs/plans/m5a-diff.md). Nothing happens
// while the commit tab is active. ⌘ keys stay in shortcuts.ts. In a text field Esc only leaves it.
export function onHistoryKey(e: KeyboardEvent, store: HistoryStore, tabs?: TabsStore | null) {
  if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
  if (tabs && tabs.getState().active !== "history") return;
  if (editable(e.target)) {
    if (e.key === "Escape") e.target.blur();
    return;
  }
  const s = store.getState();
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    e.preventDefault();
    s.move(e.key === "ArrowDown" ? 1 : -1);
  } else if (e.key === "Enter" && !e.shiftKey && tabs && s.selection) {
    e.preventDefault();
    tabs.getState().open(s.selection.commit);
  } else if (e.key === "Escape" && s.drawer) {
    e.preventDefault();
    s.closeDrawer();
  }
}

export function useHistoryKeys(store: HistoryStore | null, tabs?: TabsStore | null) {
  useEffect(() => {
    if (!store) return;
    const onKey = (e: KeyboardEvent) => onHistoryKey(e, store, tabs);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [store, tabs]);
}
