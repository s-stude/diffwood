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

export async function loadSettings(
  backend: SettingsBackend,
): Promise<{ settings: Settings; error: string | null }> {
  try {
    const { settings, invalid } = parseSettings(
      await backend.get(KEY_RECENT),
      await backend.get(KEY_LAST),
    );
    if (invalid) console.warn("[settings] stored values have a wrong type; using defaults");
    return { settings, error: null };
  } catch (err) {
    console.warn("[settings] load failed", err);
    return { settings: EMPTY_SETTINGS, error: "Could not read saved settings." };
  }
}

/** Returns an error text, or null on success. Never throws. */
export async function saveSettings(backend: SettingsBackend, s: Settings): Promise<string | null> {
  try {
    await backend.set(KEY_RECENT, s.recentRepositories);
    await backend.set(KEY_LAST, s.lastRepository);
    await backend.save();
    return null;
  } catch (err) {
    console.warn("[settings] save failed", err);
    return "Could not save recent repositories.";
  }
}

let store: LazyStore | null = null;

export const storeBackend: SettingsBackend = {
  get: (key) => getStore().get(key),
  set: (key, value) => getStore().set(key, value),
  save: () => getStore().save(),
};

function getStore(): LazyStore {
  store ??= new LazyStore("settings.json", { autoSave: false, defaults: {} });
  return store;
}
