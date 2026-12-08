import { createStore, useStore } from "zustand";
import { chooseFolder } from "../services/dialog";
import { devOpenPath, openRepository, toAppError } from "../services/git";
import { addRecent, clearRecent, removeRecent } from "../services/recent";
import {
  createSettingsWriter,
  KEY_PREFERENCES,
  loadSettings,
  SAVE_DELAY_MS,
  SAVE_ERROR,
  settingsEntries,
  settingsStatus,
  storeBackend,
  type SettingsBackend,
  type SettingsStatus,
} from "../services/settings";
import type { AppError, RepositoryInfo } from "../services/types";
import {
  defaultPreferences,
  fitBudget,
  parsePreferences,
  pruneRepositories,
  type Preferences,
} from "./preferences";

export type Deps = {
  openRepository: (path: string) => Promise<RepositoryInfo>;
  chooseFolder: () => Promise<string | null>;
  settings: SettingsBackend;
  // The Rust preflight result. Without it (tests) the store is allowed.
  settingsStatus?: () => Promise<SettingsStatus>;
  // The debounce of `save()` (500 ms); tests pass 0.
  saveDelayMs?: number;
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
  preferences: Preferences;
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
  // Changes the preferences and writes them (set now, save debounced). `previewPreferences`
  // changes only the memory, for a drag that writes once on pointer up.
  setPreferences: (update: (p: Preferences) => Preferences) => Promise<void>;
  previewPreferences: (update: (p: Preferences) => Preferences) => void;
};

type PrefsUpdate = (p: Preferences) => Preferences;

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
    // Only an open folder dialog blocks another one; a pending repository open does not
    // (docs/plans/completed/m6-desktop.md, Design → Shortcuts, dialog lock).
    let choosing = false;
    const pending: Change[] = [];

    // Preferences written by a later app version: never set, so the plugin keeps that value.
    let prefsNewer = false;
    // The preferences value the file has (or will have after the queued writes).
    let writtenPrefs: Preferences | null = null;
    const pendingPrefs: PrefsUpdate[] = [];

    const writer = createSettingsWriter(deps.settings, {
      delayMs: deps.saveDelayMs ?? SAVE_DELAY_MS,
      onResult: (error) => {
        if (error) set({ notice: error });
        else if (get().notice === SAVE_ERROR) set({ notice: null });
      },
    });

    const persist = (): Promise<void> => {
      if (!loaded || memoryOnly) return Promise.resolve();
      const s = get();
      const entries = settingsEntries({
        recentRepositories: s.recent,
        lastRepository: s.lastRepository,
      });
      if (!prefsNewer && s.preferences !== writtenPrefs) {
        entries[KEY_PREFERENCES] = s.preferences;
        writtenPrefs = s.preferences;
      }
      return writer.write(entries);
    };

    const persistPrefs = (): Promise<void> => {
      if (!loaded || memoryOnly || prefsNewer) return Promise.resolve();
      writtenPrefs = get().preferences;
      return writer.write({ [KEY_PREFERENCES]: writtenPrefs });
    };

    // The preferences after a change: entries only for roots in the recent list, within the budget.
    const settle = (p: Preferences, recent: readonly string[]): Preferences =>
      fitBudget(pruneRepositories(p, recent), recent, get().repository?.root ?? null);

    const change = (c: Change) => {
      if (!loaded) pending.push(c);
      set((s) => {
        const next = apply({ recent: s.recent, last: s.lastRepository }, c);
        return {
          recent: next.recent,
          lastRepository: next.last,
          preferences: loaded ? settle(s.preferences, next.recent) : s.preferences,
        };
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
      preferences: defaultPreferences(),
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
          memoryOnly = true;
          loaded = true;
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
          pendingPrefs.length = 0;
          set((s) => ({ notice: status.notice ?? s.notice, starting: false }));
          return;
        }
        const { settings, preferences, error } = await loadSettings(deps.settings);
        const parsed = parsePreferences(preferences);
        prefsNewer = parsed.newer;
        const merged = pending.reduce(apply, {
          recent: settings.recentRepositories,
          last: settings.lastRepository,
        });
        const prefs = pendingPrefs.reduce((p, update) => update(p), parsed.prefs);
        const changedDuringLoad = pending.length > 0 || pendingPrefs.length > 0;
        pending.length = 0;
        pendingPrefs.length = 0;
        loaded = true;
        writtenPrefs = parsed.prefs;
        set((s) => ({
          recent: merged.recent,
          lastRepository: merged.last,
          preferences: prefsNewer ? prefs : settle(prefs, merged.recent),
          notice: error ?? status?.notice ?? s.notice,
        }));
        if (!prefsNewer && get().preferences !== parsed.prefs && !changedDuringLoad)
          void persistPrefs();
        // Not awaited: the debounced save must not hold the startup screen.
        if (changedDuringLoad) void persist();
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
        if (choosing) return;
        choosing = true;
        let path: string | null;
        try {
          path = await deps.chooseFolder();
        } catch (err) {
          showError(toAppError(err));
          return;
        } finally {
          choosing = false;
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

      setPreferences: (update) => {
        if (!loaded) pendingPrefs.push(update);
        set((s) => ({
          preferences:
            loaded && !prefsNewer ? settle(update(s.preferences), s.recent) : update(s.preferences),
        }));
        return persistPrefs();
      },

      previewPreferences: (update) => set((s) => ({ preferences: update(s.preferences) })),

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
