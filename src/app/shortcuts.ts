import { isModalOpen } from "./modal";
import type { TabsStore } from "./tabs";

export type ShortcutActions = { tabs?: () => TabsStore | null };

function digit(e: KeyboardEvent): number | null {
  const code = /^Digit([1-9])$/.exec(e.code ?? "");
  if (code) return Number(code[1]);
  return /^[1-9]$/.test(e.key) ? Number(e.key) : null;
}

// ⌘1 activates History, ⌘2…⌘9 the commit tabs; a number without a tab does nothing. ⌘O, ⌘R, ⌘/
// and ⌘W are menu items (Rust `menu.rs`, M6), not page keys. ⌘R and ⇧⌘R that reach the page are
// stopped, so they cannot reload it, also while a panel is open.
export function onAppKey(e: KeyboardEvent, actions: ShortcutActions) {
  if (!e.metaKey || e.altKey || e.ctrlKey) return;
  if (e.key.toLowerCase() === "r") {
    e.preventDefault();
    return;
  }
  if (isModalOpen()) return;
  const n = digit(e);
  if (n !== null && !e.shiftKey && actions.tabs?.()?.getState().activateIndex(n))
    e.preventDefault();
}
