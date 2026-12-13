import { DRAWER_MAX, DRAWER_MIN, TABLE_MIN } from "../views/history/drawerWidth";

// Saved preferences (docs/plans/completed/m6-desktop.md, Design → Preferences): key `preferences` in
// settings.json, next to the recent list.
export type DiffMode = "split" | "inline";

export type RepoPrefs = {
  branchFolders: string[];
  drawerFolders: string[];
  commitFolders: string[];
  allLanes: boolean;
};

export type Preferences = {
  version: 1;
  diffMode: DiffMode;
  diffWrap: boolean;
  sidebarWidth: number;
  drawerWidth: number;
  repositories: Record<string, RepoPrefs>;
};

export const PREFERENCES_VERSION = 1;
export const SIDEBAR_WIDTH = 240;
export const SIDEBAR_MIN = 180;
export const SIDEBAR_MAX = 420;
export const DRAWER_WIDTH = 320;
export const MAX_KEY_BYTES = 1024;
export const BUDGET_BYTES = 256 * 1024;

export type FolderList = "branchFolders" | "drawerFolders" | "commitFolders";
export const FOLDER_LISTS: readonly FolderList[] = [
  "branchFolders",
  "drawerFolders",
  "commitFolders",
];

export function defaultRepoPrefs(): RepoPrefs {
  return { branchFolders: ["tags"], drawerFolders: [], commitFolders: [], allLanes: false };
}

export function defaultPreferences(): Preferences {
  return {
    version: 1,
    diffMode: "split",
    diffWrap: false,
    sidebarWidth: SIDEBAR_WIDTH,
    drawerWidth: DRAWER_WIDTH,
    repositories: {},
  };
}

export function repoPrefs(p: Preferences, root: string): RepoPrefs {
  return p.repositories[root] ?? defaultRepoPrefs();
}

const encoder = new TextEncoder();

export function utf8Bytes(text: string): number {
  return encoder.encode(text).length;
}

export function jsonBytes(value: unknown): number {
  return utf8Bytes(JSON.stringify(value));
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const clampWidth = (v: number, min: number, max: number) =>
  Math.round(Math.min(max, Math.max(min, v)));

function parseWidth(
  v: unknown,
  min: number,
  max: number,
  fallback: number,
  field: string,
  warn: Warn,
) {
  if (typeof v === "number" && Number.isFinite(v)) return clampWidth(v, min, max);
  if (v !== undefined) warn(field);
  return fallback;
}

function parseFolders(v: unknown, fallback: string[], field: string, warn: Warn): string[] {
  if (Array.isArray(v) && v.every((k) => typeof k === "string")) {
    return [...new Set(v as string[])].filter((k) => utf8Bytes(k) <= MAX_KEY_BYTES);
  }
  if (v !== undefined) warn(field);
  return fallback;
}

type Warn = (field: string) => void;

function parseRepo(v: unknown, root: string, warn: Warn): RepoPrefs {
  const d = defaultRepoPrefs();
  if (!isRecord(v)) {
    warn(`repositories[${root}]`);
    return d;
  }
  const at = (f: string) => `repositories[${root}].${f}`;
  let allLanes = d.allLanes;
  if (typeof v.allLanes === "boolean") allLanes = v.allLanes;
  else if (v.allLanes !== undefined) warn(at("allLanes"));
  return {
    branchFolders: parseFolders(v.branchFolders, d.branchFolders, at("branchFolders"), warn),
    drawerFolders: parseFolders(v.drawerFolders, d.drawerFolders, at("drawerFolders"), warn),
    commitFolders: parseFolders(v.commitFolders, d.commitFolders, at("commitFolders"), warn),
    allLanes,
  };
}

// Each field is checked alone: a wrong field gets its default, the others stay. `newer` is a file
// written by a later app version: nothing is read, and the caller never writes the key.
export function parsePreferences(raw: unknown): { prefs: Preferences; newer: boolean } {
  const prefs = defaultPreferences();
  if (raw === undefined || raw === null) return { prefs, newer: false };
  const warn: Warn = (field) =>
    console.warn(`[settings] preferences.${field} is not valid; using the default`);
  if (!isRecord(raw)) {
    console.warn("[settings] preferences is not an object; using defaults");
    return { prefs, newer: false };
  }
  if (typeof raw.version === "number" && raw.version > PREFERENCES_VERSION) {
    console.warn(`[settings] preferences version ${raw.version} is newer; not read or written`);
    return { prefs, newer: true };
  }
  if (raw.version !== PREFERENCES_VERSION) warn("version");
  if (raw.diffMode === "split" || raw.diffMode === "inline") prefs.diffMode = raw.diffMode;
  else if (raw.diffMode !== undefined) warn("diffMode");
  if (typeof raw.diffWrap === "boolean") prefs.diffWrap = raw.diffWrap;
  else if (raw.diffWrap !== undefined) warn("diffWrap");
  prefs.sidebarWidth = parseWidth(
    raw.sidebarWidth,
    SIDEBAR_MIN,
    SIDEBAR_MAX,
    SIDEBAR_WIDTH,
    "sidebarWidth",
    warn,
  );
  prefs.drawerWidth = parseWidth(
    raw.drawerWidth,
    DRAWER_MIN,
    DRAWER_MAX,
    DRAWER_WIDTH,
    "drawerWidth",
    warn,
  );
  if (isRecord(raw.repositories)) {
    for (const [root, v] of Object.entries(raw.repositories)) {
      if (root.length > 0) prefs.repositories[root] = parseRepo(v, root, warn);
    }
  } else if (raw.repositories !== undefined) warn("repositories");
  return { prefs, newer: false };
}

export function withRepo(p: Preferences, root: string, patch: Partial<RepoPrefs>): Preferences {
  return { ...p, repositories: { ...p.repositories, [root]: { ...repoPrefs(p, root), ...patch } } };
}

// A folder key goes into a saved list only when it is at most MAX_KEY_BYTES long.
export function withFolder(list: readonly string[], key: string, collapsed: boolean): string[] {
  const rest = list.filter((k) => k !== key);
  return collapsed && utf8Bytes(key) <= MAX_KEY_BYTES ? [...rest, key] : rest;
}

export function folderList(folders: Iterable<string>): string[] {
  return [...folders].filter((k) => utf8Bytes(k) <= MAX_KEY_BYTES);
}

// Only repositories in the recent list keep an entry.
export function pruneRepositories(p: Preferences, recent: readonly string[]): Preferences {
  const keep = new Set(recent);
  const roots = Object.keys(p.repositories);
  if (roots.every((r) => keep.has(r))) return p;
  const repositories: Record<string, RepoPrefs> = {};
  for (const r of roots) if (keep.has(r)) repositories[r] = p.repositories[r];
  return { ...p, repositories };
}

// The serialized preferences stay at most BUDGET_BYTES: the folder lists of the repository opened
// least recently are emptied first (never the current one's); if the current repository alone is
// over, its oldest keys go first, from its longest list.
export function fitBudget(
  p: Preferences,
  recent: readonly string[],
  current: string | null,
  budget = BUDGET_BYTES,
): Preferences {
  if (jsonBytes(p) <= budget) return p;
  const roots = Object.keys(p.repositories);
  const order = [
    ...roots.filter((r) => !recent.includes(r)),
    ...[...recent].reverse().filter((r) => roots.includes(r)),
  ].filter((r) => r !== current);
  let next = p;
  for (const root of order) {
    const repo = next.repositories[root];
    if (FOLDER_LISTS.every((l) => repo[l].length === 0)) continue;
    next = withRepo(next, root, { branchFolders: [], drawerFolders: [], commitFolders: [] });
    if (jsonBytes(next) <= budget) return next;
  }
  if (current === null || !next.repositories[current]) return next;
  const lists = Object.fromEntries(
    FOLDER_LISTS.map((l) => [l, [...next.repositories[current][l]]]),
  ) as Record<FolderList, string[]>;
  let size = jsonBytes(next);
  while (size > budget) {
    const longest = FOLDER_LISTS.reduce((a, b) =>
      jsonBytes(lists[b]) > jsonBytes(lists[a]) ? b : a,
    );
    if (lists[longest].length === 0) break;
    const drop = Math.max(1, Math.ceil(lists[longest].length / 64));
    lists[longest].splice(0, drop);
    size = jsonBytes(withRepo(next, current, lists));
  }
  return withRepo(next, current, lists);
}

// The sidebar width on screen: the saved width, within 180–420 and leaving the main area at least
// TABLE_MIN plus `reserved` (the drawer when it is open).
export function sidebarWidthFor(width: number, total: number, reserved: number): number {
  const max = Math.min(SIDEBAR_MAX, Math.max(SIDEBAR_MIN, total - TABLE_MIN - reserved));
  return clampWidth(width, SIDEBAR_MIN, max);
}
