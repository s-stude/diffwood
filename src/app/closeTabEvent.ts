import { useEffect } from "react";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { isModalOpen } from "./modal";
import type { TabsStore } from "./tabs";

export const CLOSE_TAB_EVENT = "close-tab";

// One listener for the life of the app for the "Close Tab" menu item (⌘W; docs/plans/completed/m5b-tabs.md,
// Design → ⌘W). A `listen()` that resolves after the cleanup is removed at once, and until then
// its handler does nothing, so a remount never closes two tabs. On History, and while a panel is
// open (M6 Modal frame), the event does nothing.
export function useCloseTabEvent(tabs: () => TabsStore | null) {
  useEffect(() => {
    let disposed = false;
    let unlisten: UnlistenFn | null = null;
    listen(CLOSE_TAB_EVENT, () => {
      if (!disposed && !isModalOpen()) tabs()?.getState().close();
    }).then(
      (u) => {
        if (disposed) u();
        else unlisten = u;
      },
      () => undefined,
    );
    return () => {
      disposed = true;
      unlisten?.();
    };
  }, [tabs]);
}
