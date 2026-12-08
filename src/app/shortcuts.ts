import { currentHistory } from "./currentHistory";
import type { TabsStore } from "./tabs";

export type ShortcutActions = { chooseAndOpen: () => void; tabs?: () => TabsStore | null };

function digit(e: KeyboardEvent): number | null {
  const code = /^Digit([1-9])$/.exec(e.code ?? "");
  if (code) return Number(code[1]);
  return /^[1-9]$/.test(e.key) ? Number(e.key) : null;
}

// ⌘O opens a repository; ⌘R refreshes the history. ⌘R and ⇧⌘R never reach the WebView, so
// they cannot reload the page. ⌘1 activates History, ⌘2…⌘9 the commit tabs; a number without a
// tab does nothing. ⌘W is a menu item (Rust `menu.rs`), not a page key.
export function onAppKey(e: KeyboardEvent, actions: ShortcutActions) {
  if (!e.metaKey || e.altKey || e.ctrlKey) return;
  const key = e.key.toLowerCase();
  const n = digit(e);
  if (n !== null) {
    if (e.shiftKey) return;
    if (actions.tabs?.()?.getState().activateIndex(n)) e.preventDefault();
  } else if (key === "o" && !e.shiftKey) {
    e.preventDefault();
    actions.chooseAndOpen();
  } else if (key === "r") {
    e.preventDefault();
    if (e.shiftKey || e.repeat) return;
    const store = currentHistory.getState().store;
    if (store && !store.getState().loadingRefs) void store.getState().refresh();
  }
}
