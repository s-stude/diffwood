export const ROW = 28;
export const HEADER = 28;

// The scroll offset that shows row `index` whole, below the sticky header (which takes the
// first HEADER pixels of the scroller), or null when it shows already.
export function scrollFor(index: number, scrollTop: number, height: number): number | null {
  const top = index * ROW;
  if (top < scrollTop) return top;
  const bottom = HEADER + top + ROW;
  if (bottom > scrollTop + height) return bottom - height;
  return null;
}
