import { useEffect } from "react";
import { selectedRange, type HistoryStore } from "../../app/history";
import { commitRange } from "../../services/range";
import { isModalOpen } from "../../app/modal";
import type { TabsStore } from "../../app/tabs";

// A focused control (a button, a link, a tab, a menu item) handles Enter itself.
function control(t: EventTarget | null): boolean {
  return (
    t instanceof Element &&
    t.closest(
      "button, a[href], summary, [role=button], [role=menuitem], [role=tab], [role=option]",
    ) !== null
  );
}

export function editable(t: EventTarget | null): t is HTMLElement {
  if (!(t instanceof HTMLElement)) return false;
  return t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName);
}

// ↑ ↓ move the commit selection, ⇧↑ ⇧↓ extend it to a range (docs/plans/completed/multi-commit-diff.md), Page Up / Page Down by one page, Home / End to the first or last
// loaded row (docs/plans/completed/m5b-tabs.md), Esc closes the drawer (docs/plans/completed/m4-details.md, Keyboard),
// Enter opens the selected commit in the commit tab (docs/plans/completed/m5a-diff.md). Nothing happens
// while the commit tab is active. ⌘ keys stay in shortcuts.ts. In a text field Esc only leaves it.
export function onHistoryKey(e: KeyboardEvent, store: HistoryStore, tabs?: TabsStore | null) {
  if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
  if (isModalOpen()) return;
  if (tabs && tabs.getState().active !== "history") return;
  if (editable(e.target)) {
    if (e.key === "Escape") e.target.blur();
    return;
  }
  const s = store.getState();
  if ((e.key === "ArrowDown" || e.key === "ArrowUp") && e.shiftKey) {
    e.preventDefault();
    s.extend(e.key === "ArrowDown" ? 1 : -1);
  } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    e.preventDefault();
    s.move(e.key === "ArrowDown" ? 1 : -1);
  } else if ((e.key === "PageDown" || e.key === "PageUp") && !e.shiftKey) {
    e.preventDefault();
    s.page(e.key === "PageDown" ? 1 : -1);
  } else if ((e.key === "Home" || e.key === "End") && !e.shiftKey) {
    e.preventDefault();
    s.selectEdge(e.key === "Home" ? "first" : "last");
  } else if (e.key === "Enter" && !e.shiftKey && tabs && s.selection && !control(e.target)) {
    e.preventDefault();
    const range = selectedRange(s);
    if (range) {
      tabs.getState().open(range.newest, {
        range: { ...commitRange(range.commits), oldestCommit: range.oldest },
      });
    } else tabs.getState().open(s.selection.commit);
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
