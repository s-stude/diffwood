import { createStore, useStore } from "zustand";
import { chooseFolder } from "../services/dialog";
import { openRepository, toAppError } from "../services/git";
import { addRecent, clearRecent, removeRecent } from "../services/recent";
import {
  loadSettings,
  saveSettings,
  storeBackend,
  type SettingsBackend,
} from "../services/settings";
import type { AppError, RepositoryInfo } from "../services/types";

export type Deps = {
  openRepository: (path: string) => Promise<RepositoryInfo>;
  chooseFolder: () => Promise<string | null>;
  settings: SettingsBackend;
};

export type AppState = {
  starting: boolean;
  repository: RepositoryInfo | null;
  home: string | null;
  recent: string[];
  lastRepository: string | null;
  welcomeError: AppError | null;
  switchError: AppError | null;
  notice: string | null;
  busy: boolean;
  requestId: number;
  setHome: (home: string | null) => void;
  /** Reads settings and reopens the last repository. A user open that starts meanwhile wins. */
  startup: () => Promise<void>;
  /** Opens a path. Only the latest request may change the state. Returns true when this request opened it. */
  openPath: (path: string) => Promise<boolean>;
  chooseAndOpen: () => Promise<void>;
  clearRecentRepositories: () => Promise<void>;
  dismissSwitchError: () => void;
  dismissNotice: () => void;
};

export function createAppStore(deps: Deps) {
  return createStore<AppState>()((set, get) => {
    // Nothing is saved before the stored settings are loaded, or a list with only the new entry would replace them.
    let loaded = false;
    let startupStarted = false;
    const persist = async () => {
      if (!loaded) return;
      const error = await saveSettings(deps.settings, {
        recentRepositories: get().recent,
        lastRepository: get().lastRepository,
      });
      if (error) set({ notice: error });
    };

    const showError = (error: AppError) => {
      if (get().repository) set({ switchError: error });
      else set({ welcomeError: error });
    };

    return {
      starting: true,
      repository: null,
      home: null,
      recent: [],
      lastRepository: null,
      welcomeError: null,
      switchError: null,
      notice: null,
      busy: false,
      requestId: 0,

      setHome: (home) => set({ home }),

      startup: async () => {
        if (startupStarted) return;
        startupStarted = true;
        const { settings, error } = await loadSettings(deps.settings);
        loaded = true;
        const opened = get().repository;
        set((s) => ({
          recent: opened
            ? addRecent(settings.recentRepositories, opened.root)
            : settings.recentRepositories,
          lastRepository: opened ? opened.root : settings.lastRepository,
          notice: error ?? s.notice,
        }));
        // A user open finished while settings were loading: keep it and save the merged list.
        if (opened) await persist();
        const last = settings.lastRepository;
        if (last && get().requestId === 0) await get().openPath(last);
        set({ starting: false });
      },

      openPath: async (path) => {
        const id = get().requestId + 1;
        set({ requestId: id, busy: true });
        try {
          const repository = await deps.openRepository(path);
          if (get().requestId !== id) return false;
          set((s) => ({
            repository,
            recent: addRecent(s.recent, repository.root),
            lastRepository: repository.root,
            welcomeError: null,
            switchError: null,
            busy: false,
          }));
          await persist();
          return true;
        } catch (err) {
          if (get().requestId !== id) return false;
          const error = toAppError(err);
          set({ busy: false });
          // Only a confirmed missing folder leaves the list; other causes can be temporary.
          if (error.code === "path_not_found") {
            set((s) => ({
              recent: removeRecent(s.recent, path),
              lastRepository: s.lastRepository === path ? null : s.lastRepository,
            }));
            await persist();
          }
          showError(error);
          return false;
        }
      },

      chooseAndOpen: async () => {
        let path: string | null;
        try {
          path = await deps.chooseFolder();
        } catch (err) {
          showError(toAppError(err));
          return;
        }
        if (path) await get().openPath(path);
      },

      clearRecentRepositories: async () => {
        set((s) => ({ recent: clearRecent(s.repository?.root ?? null) }));
        await persist();
      },

      dismissSwitchError: () => set({ switchError: null }),
      dismissNotice: () => set({ notice: null }),
    };
  });
}

export const appStore = createAppStore({ openRepository, chooseFolder, settings: storeBackend });

export function useApp<T>(selector: (s: AppState) => T): T {
  return useStore(appStore, selector);
}
