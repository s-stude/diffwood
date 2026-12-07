import { createStore, useStore } from "zustand";
import { chooseFolder } from "../services/dialog";
import { openRepository, toAppError } from "../services/git";
import type { AppError, RepositoryInfo } from "../services/types";

export type Deps = {
  openRepository: (path: string) => Promise<RepositoryInfo>;
  chooseFolder: () => Promise<string | null>;
};

export type AppState = {
  screen: "welcome" | "repository";
  repository: RepositoryInfo | null;
  home: string | null;
  welcomeError: AppError | null;
  switchError: AppError | null;
  busy: boolean;
  requestId: number;
  setHome: (home: string | null) => void;
  /** Opens a path. Only the latest request may change the state. Returns true when this request opened it. */
  openPath: (path: string) => Promise<boolean>;
  chooseAndOpen: () => Promise<void>;
  dismissSwitchError: () => void;
};

export function createAppStore(deps: Deps) {
  return createStore<AppState>()((set, get) => ({
    screen: "welcome",
    repository: null,
    home: null,
    welcomeError: null,
    switchError: null,
    busy: false,
    requestId: 0,

    setHome: (home) => set({ home }),

    openPath: async (path) => {
      const id = get().requestId + 1;
      set({ requestId: id, busy: true });
      try {
        const repository = await deps.openRepository(path);
        if (get().requestId !== id) return false;
        set({
          repository,
          screen: "repository",
          welcomeError: null,
          switchError: null,
          busy: false,
        });
        return true;
      } catch (err) {
        if (get().requestId !== id) return false;
        const error = toAppError(err);
        // A failed switch keeps the open repository.
        if (get().repository) set({ switchError: error, busy: false });
        else set({ welcomeError: error, busy: false });
        return false;
      }
    },

    chooseAndOpen: async () => {
      let path: string | null;
      try {
        path = await deps.chooseFolder();
      } catch (err) {
        const error = toAppError(err);
        if (get().repository) set({ switchError: error });
        else set({ welcomeError: error });
        return;
      }
      if (path) await get().openPath(path);
    },

    dismissSwitchError: () => set({ switchError: null }),
  }));
}

export const appStore = createAppStore({ openRepository, chooseFolder });

export function useApp<T>(selector: (s: AppState) => T): T {
  return useStore(appStore, selector);
}
