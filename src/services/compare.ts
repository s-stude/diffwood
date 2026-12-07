// The comparison base of a commit (roadmap M4, shared with M5): a normal commit vs its parent,
// a merge vs the selected parent (first parent by default), a root commit vs the empty tree
// (`null`). Every request whose result depends on it takes the base.
export function comparisonBase(parents: readonly string[], index = 0): string | null {
  if (parents.length === 0) {
    if (index !== 0) throw new RangeError(`No parent ${index}: the commit has no parents.`);
    return null;
  }
  const base = parents[index];
  if (base === undefined) {
    throw new RangeError(`No parent ${index}: the commit has ${parents.length}.`);
  }
  return base;
}
