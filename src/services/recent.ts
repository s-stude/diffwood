export const MAX_RECENT = 10;

export function addRecent(list: readonly string[], root: string): string[] {
  return [root, ...list.filter((r) => r !== root)].slice(0, MAX_RECENT);
}

export function removeRecent(list: readonly string[], root: string): string[] {
  return list.filter((r) => r !== root);
}

/** Keeps only the open repository, so the list still shows where you are. */
export function clearRecent(current: string | null): string[] {
  return current ? [current] : [];
}
