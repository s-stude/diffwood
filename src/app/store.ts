import { createStore, useStore } from "zustand";
import { chooseFolder } from "../services/dialog";
import { devOpenPath, openRepository, toAppError } from "../services/git";
import { addRecent, clearRecent, removeRecent } from "../services/recent";
import {
  loadSettings,
  saveSettings,
  settingsStatus,
  storeBackend,
  type SettingsBackend,
  type SettingsStatus,
} from "../services/settings";
import type { AppError, RepositoryInfo } from "../services/types";

export type Deps = {
  openRepository: (path: string) => Promise<RepositoryInfo>;
  chooseFolder: () => Promise<string | null>;
  settings: SettingsBackend;
  // The Rust preflight result. Without it (tests) the store is allowed.
  settingsStatus?: () => Promise<SettingsStatus>;
  // Debug builds only: a path from GITVIEW_OPEN. The app opens it and never loads or saves
  // settings, so a check on a test fixture does not change the user's recent list.
  devOpenPath?: () => Promise<string | null>;
};

export type AppState = {
  starting: boolean;
  opening: string | null;
  repository: RepositoryInfo | null;
  home: string | null;
  recent: string[];
  lastRepository: string | null;
  welcomeError: AppError | null;
  switchError: AppError | null;
  notice: string | null;
  busy: boolean;
  requestId: number;
  openedId: number;
  setHome: (home: string | null) => void;
  startup: () => Promise<void>;
  openPath: (path: string) => Promise<boolean>;
  chooseAndOpen: () => Promise<void>;
  cancelOpening: () => void;
  clearRecentRepositories: () => Promise<void>;
  dismissSwitchError: () => void;
  dismissNotice: () => void;
  setRepositoryInfo: (info: RepositoryInfo, openedId: number) => void;
};

// A change to the recent list or the last repository. Changes made before the stored
// settings are loaded are replayed on the loaded values, in order.
type Change =
  | { kind: "opened"; root: string }
  | { kind: "removed"; root: string }
  | { kind: "cleared"; keep: string | null };

type Saved = { recent: string[]; last: string | null };

function apply(s: Saved, c: Change): Saved {
  switch (c.kind) {
    case "opened":
      return { recent: addRecent(s.recent, c.root), last: c.root };
    case "removed":
      return { recent: removeRecent(s.recent, c.root), last: s.last === c.root ? null : s.last };
    case "cleared":
      return { recent: clearRecent(c.keep), last: s.last };
  }
}

export function createAppStore(deps: Deps) {
  return createStore<AppState>()((set, get) => {
    let loaded = false;
    // The preflight did not allow the store: changes live in memory for this session.
    let memoryOnly = false;
    let startupStarted = false;
    const pending: Change[] = [];

    // Writes run one after another. Each write saves the state at the time it runs,
    // so the last write always saves the newest state.
    let queue: Promise<void> = Promise.resolve();
    let writeRev = 0;
    const SAVE_ERROR = "Could not save recent repositories.";

    const persist = (): Promise<void> => {
      if (!loaded || memoryOnly) return Promise.resolve();
      const rev = ++writeRev;
      queue = queue.then(async () => {
        if (rev !== writeRev) return;
        const error = await saveSettings(deps.settings, {
          recentRepositories: get().recent,
          lastRepository: get().lastRepository,
        });
        if (rev !== writeRev) return;
        if (error) set({ notice: error });
        else if (get().notice === SAVE_ERROR) set({ notice: null });
      });
      return queue;
    };

    const change = (c: Change) => {
      if (!loaded) pending.push(c);
      set((s) => {
        const next = apply({ recent: s.recent, last: s.lastRepository }, c);
        return { recent: next.recent, lastRepository: next.last };
      });
    };

    const showError = (error: AppError) => {
      if (get().repository) set({ switchError: error });
      else set({ welcomeError: error });
    };

    return {
      starting: true,
      opening: null,
      repository: null,
      home: null,
      recent: [],
      lastRepository: null,
      welcomeError: null,
      switchError: null,
      notice: null,
      busy: false,
      requestId: 0,
      // Grows only on a successful open (also a reopen of the same root): the lifetime of
      // the open repository. `requestId` also grows on failed and cancelled opens.
      openedId: 0,

      setHome: (home) => set({ home }),

      startup: async () => {
        if (startupStarted) return;
        startupStarted = true;
        const devPath = deps.devOpenPath ? await deps.devOpenPath().catch(() => null) : null;
        if (devPath) {
          const open = get().openPath(devPath);
          set({ starting: false });
          await open;
          return;
        }
        const status = deps.settingsStatus ? await deps.settingsStatus() : null;
        if (status && !status.storeAllowed) {
          memoryOnly = true;
          loaded = true;
          pending.length = 0;
          set((s) => ({ notice: status.notice ?? s.notice, starting: false }));
          return;
        }
        const { settings, error } = await loadSettings(deps.settings);
        const merged = pending.reduce(apply, {
          recent: settings.recentRepositories,
          last: settings.lastRepository,
        });
        const changedDuringLoad = pending.length > 0;
        pending.length = 0;
        loaded = true;
        set((s) => ({
          recent: merged.recent,
          lastRepository: merged.last,
          notice: error ?? status?.notice ?? s.notice,
        }));
        if (changedDuringLoad) await persist();
        const last = settings.lastRepository;
        // openPath sets `opening` before its first await, so the Opening screen replaces the
        // startup screen at once. `starting` must not wait for the reopen: it can wait for a
        // macOS access question, and Cancel or another open must lead back to Welcome.
        const reopen = last && get().requestId === 0 ? get().openPath(last) : null;
        set({ starting: false });
        if (reopen) await reopen;
      },

      openPath: async (path) => {
        const id = get().requestId + 1;
        set({ requestId: id, busy: true, opening: path });
        try {
          const repository = await deps.openRepository(path);
          if (get().requestId !== id) return false;
          set((s) => ({
            repository,
            openedId: s.openedId + 1,
            welcomeError: null,
            switchError: null,
            busy: false,
            opening: null,
          }));
          change({ kind: "opened", root: repository.root });
          await persist();
          return true;
        } catch (err) {
          if (get().requestId !== id) return false;
          const error = toAppError(err);
          set({ busy: false, opening: null });
          // Only a confirmed missing folder leaves the list; other causes can be temporary.
          if (error.code === "path_not_found") {
            change({ kind: "removed", root: path });
            await persist();
            if (get().requestId !== id) return false;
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

      // Stops waiting for the current open; its late result is ignored (request counter).
      cancelOpening: () => {
        if (!get().opening) return;
        set((s) => ({ requestId: s.requestId + 1, busy: false, opening: null }));
      },

      clearRecentRepositories: async () => {
        change({ kind: "cleared", keep: get().repository?.root ?? null });
        await persist();
      },

      dismissSwitchError: () => set({ switchError: null }),
      dismissNotice: () => set({ notice: null }),

      // A late refresh of a repository that is no longer open (or was opened again) writes nothing.
      setRepositoryInfo: (info, openedId) => {
        const { repository } = get();
        if (openedId !== get().openedId || !repository || info.root !== repository.root) return;
        set({ repository: info });
      },
    };
  });
}

export const appStore = createAppStore({
  openRepository,
  chooseFolder,
  settings: storeBackend,
  settingsStatus,
  devOpenPath,
});

export function useApp<T>(selector: (s: AppState) => T): T {
  return useStore(appStore, selector);
}
