import type { Ref, RefKind } from "./types";

export type SectionKey = "local" | "remote" | "tags";

export type TreeRow =
  | { type: "section"; key: SectionKey; title: string; count: number; collapsed: boolean }
  | { type: "folder"; key: string; name: string; depth: number; collapsed: boolean }
  | { type: "ref"; ref: Ref; label: string; depth: number; match: [number, number] | null }
  | { type: "more"; key: string; hidden: number };

export const SECTION_LIMIT = 1000;

const SECTIONS: { key: SectionKey; title: string; kind: RefKind }[] = [
  { key: "local", title: "Local", kind: "local" },
  { key: "remote", title: "Remote", kind: "remote" },
  { key: "tags", title: "Tags", kind: "tag" },
];

type Leaf = { name: string; ref: Ref };
type Folder = { name: string; path: string; folders: Map<string, Folder>; leaves: Leaf[] };

function folder(name: string, path: string): Folder {
  return { name, path, folders: new Map(), leaves: [] };
}

// Folders by "/": `a` and `a/b` can both exist, a branch next to a folder of the same name.
function buildTree(refs: Ref[]): Folder {
  const root = folder("", "");
  for (const ref of refs) {
    const parts = ref.name.split("/");
    let node = root;
    for (const part of parts.slice(0, -1)) {
      const path = node.path ? `${node.path}/${part}` : part;
      let next = node.folders.get(part);
      if (!next) {
        next = folder(part, path);
        node.folders.set(part, next);
      }
      node = next;
    }
    node.leaves.push({ name: parts[parts.length - 1], ref });
  }
  return root;
}

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);

export function matchRange(name: string, query: string): [number, number] | null {
  if (!query) return null;
  const i = name.toLowerCase().indexOf(query.toLowerCase());
  return i < 0 ? null : [i, i + query.length];
}

// Rows of the branch explorer: sections, folders (first, by name), then refs (by name).
// While a query is set, a section shows its matching refs as a flat list of full names (a
// match can span a "/"). A section shows at most `limit` rows (folders and refs) and then one
// "more" row with the number of refs that are not shown.
export function buildRows(
  refs: Ref[],
  query: string,
  collapsed: ReadonlySet<string>,
  limit = SECTION_LIMIT,
): TreeRow[] {
  const q = query.trim();
  const rows: TreeRow[] = [];
  for (const section of SECTIONS) {
    const shown = refs.filter(
      (r) => r.kind === section.kind && (!q || matchRange(r.name, q) !== null),
    );
    if (q && shown.length === 0) continue;
    const sectionCollapsed = !q && collapsed.has(section.key);
    rows.push({
      type: "section",
      key: section.key,
      title: section.title,
      count: shown.length,
      collapsed: sectionCollapsed,
    });
    if (sectionCollapsed) continue;
    let left = limit;
    let hidden = 0;
    if (q) {
      for (const ref of [...shown].sort(byName)) {
        if (left <= 0) {
          hidden += 1;
          continue;
        }
        left -= 1;
        rows.push({ type: "ref", ref, label: ref.name, depth: 0, match: matchRange(ref.name, q) });
      }
    } else {
      const walk = (node: Folder, depth: number) => {
        for (const f of [...node.folders.values()].sort(byName)) {
          if (left <= 0) {
            hidden += count(f);
            continue;
          }
          left -= 1;
          const key = `${section.key}/${f.path}`;
          const closed = collapsed.has(key);
          rows.push({ type: "folder", key, name: f.name, depth, collapsed: closed });
          if (!closed) walk(f, depth + 1);
        }
        for (const leaf of [...node.leaves].sort(byName)) {
          if (left <= 0) {
            hidden += 1;
            continue;
          }
          left -= 1;
          rows.push({ type: "ref", ref: leaf.ref, label: leaf.name, depth, match: null });
        }
      };
      walk(buildTree(shown), 0);
    }
    if (hidden > 0) rows.push({ type: "more", key: `${section.key}/more`, hidden });
  }
  return rows;
}

function count(node: Folder): number {
  let n = node.leaves.length;
  for (const f of node.folders.values()) n += count(f);
  return n;
}
