import { invoke } from "@tauri-apps/api/core";
import { LazyStore } from "@tauri-apps/plugin-store";
import { MAX_RECENT } from "./recent";

export type Settings = { recentRepositories: string[]; lastRepository: string | null };

export type SettingsBackend = {
  get(key: string): Promise<unknown>;
  set(key: string, value: unknown): Promise<void>;
  save(): Promise<void>;
};

export const EMPTY_SETTINGS: Settings = { recentRepositories: [], lastRepository: null };

const KEY_RECENT = "recentRepositories";
const KEY_LAST = "lastRepository";

export function parseSettings(
  recent: unknown,
  last: unknown,
): { settings: Settings; invalid: boolean } {
  let invalid = false;
  let recentRepositories: string[] = [];
  if (Array.isArray(recent) && recent.every((r) => typeof r === "string" && r.length > 0)) {
    recentRepositories = [...new Set(recent as string[])].slice(0, MAX_RECENT);
  } else if (recent !== undefined && recent !== null) {
    invalid = true;
  }
  let lastRepository: string | null = null;
  if (typeof last === "string" && last.length > 0) lastRepository = last;
  else if (last !== undefined && last !== null) invalid = true;
  return { settings: { recentRepositories, lastRepository }, invalid };
}

export const KEY_PREFERENCES = "preferences";
export const LOAD_ERROR = "Could not read saved settings.";
export const SAVE_ERROR = "Could not save settings.";
export const SAVE_DELAY_MS = 500;

// `preferences` is returned raw: src/app/preferences.ts parses it.
export async function loadSettings(
  backend: SettingsBackend,
): Promise<{ settings: Settings; preferences: unknown; error: string | null }> {
  try {
    const { settings, invalid } = parseSettings(
      await backend.get(KEY_RECENT),
      await backend.get(KEY_LAST),
    );
    if (invalid) console.warn("[settings] stored values have a wrong type; using defaults");
    return { settings, preferences: await backend.get(KEY_PREFERENCES), error: null };
  } catch (err) {
    console.warn("[settings] load failed", err);
    return { settings: EMPTY_SETTINGS, preferences: undefined, error: LOAD_ERROR };
  }
}

export function settingsEntries(s: Settings): Record<string, unknown> {
  return { [KEY_RECENT]: s.recentRepositories, [KEY_LAST]: s.lastRepository };
}

// One write queue for the whole file (recent list and preferences). `set` reaches the plugin store
// at once, in call order, so the plugin's exit save always has the newest values; `save()` runs
// `delayMs` after the last write, and only one backend call runs at a time. An entry whose `set`
// fails stays unsent (a newer value of the same key replaces it) and is set again before the next
// save; a save reports success only when every entry was set. The promise of a write settles when
// the save that includes it has finished. `onResult` gets SAVE_ERROR or null after each save, in
// order, so a newer good save clears an older error.
export type SettingsWriter = { write: (entries: Record<string, unknown>) => Promise<void> };

export function createSettingsWriter(
  backend: SettingsBackend,
  opts: { delayMs: number; onResult: (error: string | null) => void },
): SettingsWriter {
  let chain: Promise<void> = Promise.resolve();
  let timer: ReturnType<typeof setTimeout> | null = null;
  let waiters: (() => void)[] = [];
  const unsent = new Map<string, unknown>();

  const setUnsent = async (): Promise<boolean> => {
    for (const [key, value] of [...unsent]) {
      try {
        await backend.set(key, value);
      } catch (err) {
        console.warn("[settings] write failed", err);
        return false;
      }
      if (unsent.get(key) === value) unsent.delete(key);
    }
    return true;
  };

  const runSave = () => {
    timer = null;
    const done = waiters;
    waiters = [];
    chain = chain.then(async () => {
      let ok = await setUnsent();
      if (ok) {
        try {
          await backend.save();
        } catch (err) {
          console.warn("[settings] save failed", err);
          ok = false;
        }
      }
      opts.onResult(ok ? null : SAVE_ERROR);
      for (const resolve of done) resolve();
    });
  };

  return {
    write: (entries) => {
      for (const [key, value] of Object.entries(entries)) {
        unsent.delete(key);
        unsent.set(key, value);
      }
      chain = chain.then(async () => {
        await setUnsent();
      });
      if (timer !== null) clearTimeout(timer);
      timer = setTimeout(runSave, opts.delayMs);
      return new Promise<void>((resolve) => waiters.push(resolve));
    },
  };
}

// The result of the Rust settings preflight (src-tauri/src/settings_file.rs). When the store is not
// allowed, the page keeps the recent list and the preferences in memory and never loads the plugin
// store, so the plugin's exit save cannot create or replace the file.
export type SettingsStatus = {
  storeAllowed: boolean;
  storePath: string;
  notice: string | null;
  damagedCopy: string | null;
};

export const STATUS_FAILED: SettingsStatus = {
  storeAllowed: false,
  storePath: "",
  notice:
    "Saved settings could not be read or backed up. Changes will not be saved in this session.",
  damagedCopy: null,
};

export function parseStatus(raw: unknown): SettingsStatus {
  if (typeof raw !== "object" || raw === null) return STATUS_FAILED;
  const r = raw as Record<string, unknown>;
  const notice = typeof r.notice === "string" ? r.notice : null;
  const damagedCopy = typeof r.damagedCopy === "string" ? r.damagedCopy : null;
  if (r.storeAllowed === true && typeof r.storePath === "string" && r.storePath.startsWith("/")) {
    return { storeAllowed: true, storePath: r.storePath, notice, damagedCopy };
  }
  if (r.storeAllowed === false) {
    return {
      storeAllowed: false,
      storePath: "",
      notice: notice ?? STATUS_FAILED.notice,
      damagedCopy,
    };
  }
  return STATUS_FAILED;
}

let storePath: string | null = null;
let store: LazyStore | null = null;

export async function settingsStatus(): Promise<SettingsStatus> {
  let status: SettingsStatus;
  try {
    status = parseStatus(await invoke("settings_status"));
  } catch (err) {
    console.warn("[settings] settings_status failed", err);
    status = STATUS_FAILED;
  }
  if (status.storeAllowed) storePath = status.storePath;
  return status;
}

export const storeBackend: SettingsBackend = {
  get: async (key) => getStore().get(key),
  set: async (key, value) => getStore().set(key, value),
  save: async () => getStore().save(),
};

// The absolute path from the preflight: the plugin uses it as it is, so the preflight and the store
// always use the same file.
function getStore(): LazyStore {
  if (!storePath) throw new Error("the settings store is not allowed in this session");
  store ??= new LazyStore(storePath, { autoSave: false, defaults: {} });
  return store;
}
