import { useEffect } from "react";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";

// One listener per event for the life of the app (the pattern of closeTabEvent.ts): a `listen()`
// that resolves after the cleanup is removed at once, and until then its handler does nothing, so
// a remount never acts twice on one event.
export function useMenuEvents(handlers: Readonly<Record<string, () => void>>) {
  useEffect(() => {
    let disposed = false;
    const unlisteners: UnlistenFn[] = [];
    for (const [name, handler] of Object.entries(handlers)) {
      listen(name, () => {
        if (!disposed) handler();
      }).then(
        (u) => {
          if (disposed) u();
          else unlisteners.push(u);
        },
        () => undefined,
      );
    }
    return () => {
      disposed = true;
      for (const u of unlisteners) u();
    };
  }, [handlers]);
}
