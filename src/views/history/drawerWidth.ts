export const DRAWER_MIN = 260;
export const DRAWER_MAX = 560;
// The commit table keeps at least this width next to the drawer.
export const TABLE_MIN = 340;

// The drawer width from the stored width and the width of the main area (table + drawer).
export function drawerWidthFor(width: number, main: number): number {
  const max = Math.min(DRAWER_MAX, Math.max(DRAWER_MIN, main - TABLE_MIN));
  return Math.round(Math.min(max, Math.max(DRAWER_MIN, width)));
}
