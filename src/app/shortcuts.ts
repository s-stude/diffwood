import { currentHistory } from "./currentHistory";

export type ShortcutActions = { chooseAndOpen: () => void };

// ⌘O opens a repository; ⌘R refreshes the history. ⌘R and ⇧⌘R never reach the WebView, so
// they cannot reload the page.
export function onAppKey(e: KeyboardEvent, actions: ShortcutActions) {
  if (!e.metaKey || e.altKey || e.ctrlKey) return;
  const key = e.key.toLowerCase();
  if (key === "o" && !e.shiftKey) {
    e.preventDefault();
    actions.chooseAndOpen();
  } else if (key === "r") {
    e.preventDefault();
    if (e.shiftKey || e.repeat) return;
    const store = currentHistory.getState().store;
    if (store && !store.getState().loadingRefs) void store.getState().refresh();
  }
}
