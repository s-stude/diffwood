import type { HistoryStore } from "./history";
import { isModalOpen, modalStore } from "./modal";

export const OPEN_REPOSITORY_EVENT = "open-repository";
export const REFRESH_EVENT = "refresh";
export const SHOW_SHORTCUTS_EVENT = "show-shortcuts";
export const SHOW_NOTICES_EVENT = "show-notices";

type Deps = { chooseAndOpen: () => Promise<void>; history: () => HistoryStore | null };

// The page side of the menu items ⌘O, ⌘R and ⌘/ (docs/plans/completed/m6-desktop.md, Design → Shortcuts).
// ⌘O closes a panel, then opens the folder dialog; ⌘R does nothing while a panel is open, on the
// welcome screen and while the branches load (a held ⌘R repeats the event).
export function menuHandlers(deps: Deps): Record<string, () => void> {
  return {
    [OPEN_REPOSITORY_EVENT]: () => {
      modalStore.getState().close();
      void deps.chooseAndOpen();
    },
    [REFRESH_EVENT]: () => {
      if (isModalOpen()) return;
      const store = deps.history();
      if (store && !store.getState().loadingRefs) void store.getState().refresh();
    },
    [SHOW_SHORTCUTS_EVENT]: () => modalStore.getState().toggle("shortcuts"),
    [SHOW_NOTICES_EVENT]: () => modalStore.getState().toggle("notices"),
  };
}
