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

// Returns an error text instead of throwing.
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
