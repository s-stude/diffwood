import type { ChangedFile, FileKind, FileStatus } from "./types";

// Rows of the changed files tree (docs/plans/completed/m4-details.md, Design → Changed files tree and
// Path identity). Display text never identifies a file: three different names that are not
// UTF-8 can decode to the same text. A segment's key is `u:<text>` for UTF-8 and `x:<hex>`
// otherwise; a folder or file key joins the segment keys of its path.
export type FileRow =
  | { type: "folder"; key: string; name: string; depth: number; collapsed: boolean }
  | { type: "file"; key: string; name: string; depth: number; file: ChangedFile };

type Segment = { key: string; name: string };

// `ignoreBOM`: a leading U+FEFF is part of the name, not a mark to drop (else two names merge).
const strict = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
const lossy = new TextDecoder("utf-8", { ignoreBOM: true });

function bytesOf(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

const hexOf = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");

export function segments(path: string, pathBytes?: string): Segment[] {
  if (!pathBytes) return path.split("/").map((s) => ({ key: `u:${s}`, name: s }));
  const bytes = bytesOf(pathBytes);
  const out: Segment[] = [];
  let start = 0;
  for (let i = 0; i <= bytes.length; i++) {
    if (i < bytes.length && bytes[i] !== 0x2f) continue;
    const part = bytes.subarray(start, i);
    try {
      const text = strict.decode(part);
      out.push({ key: `u:${text}`, name: text });
    } catch {
      out.push({ key: `x:${hexOf(part)}`, name: lossy.decode(part) });
    }
    start = i + 1;
  }
  return out;
}

// The identity of a changed file (its new path, or the old path for a deletion).
export const fileKey = (f: ChangedFile) =>
  segments(f.path, f.pathBytes)
    .map((s) => s.key)
    .join("/");

type Folder = {
  key: string;
  name: string;
  folders: Map<string, Folder>;
  files: { name: string; key: string; file: ChangedFile }[];
};

const collator = new Intl.Collator("en", { numeric: true });
const byName = (a: { name: string }, b: { name: string }) => collator.compare(a.name, b.name);

function tree(files: readonly ChangedFile[]): Folder {
  const root: Folder = { key: "", name: "", folders: new Map(), files: [] };
  for (const file of files) {
    const segs = segments(file.path, file.pathBytes);
    let node = root;
    for (const seg of segs.slice(0, -1)) {
      let next = node.folders.get(seg.key);
      if (!next) {
        const key = node.key ? `${node.key}/${seg.key}` : seg.key;
        next = { key, name: seg.name, folders: new Map(), files: [] };
        node.folders.set(seg.key, next);
      }
      node = next;
    }
    const last = segs[segs.length - 1];
    node.files.push({
      name: last.name,
      key: node.key ? `${node.key}/${last.key}` : last.key,
      file,
    });
  }
  return root;
}

// Folders first, then files, both by name. A chain of folders with one child folder and no
// files is one row ("src/views/history"); its key is the key of the last folder. A chain stops
// at a collapsed folder, so a folder collapsed in one commit stays collapsed in the next.
export function buildFileRows(
  files: readonly ChangedFile[],
  collapsed: ReadonlySet<string>,
): FileRow[] {
  const rows: FileRow[] = [];
  const walk = (node: Folder, depth: number) => {
    for (const start of [...node.folders.values()].sort(byName)) {
      let f = start;
      let name = f.name;
      while (!collapsed.has(f.key) && f.files.length === 0 && f.folders.size === 1) {
        f = f.folders.values().next().value as Folder;
        name = `${name}/${f.name}`;
      }
      const closed = collapsed.has(f.key);
      rows.push({ type: "folder", key: f.key, name, depth, collapsed: closed });
      if (!closed) walk(f, depth + 1);
    }
    for (const leaf of [...node.files].sort(byName)) {
      rows.push({ type: "file", key: leaf.key, name: leaf.name, depth, file: leaf.file });
    }
  };
  walk(tree(files), 0);
  return rows;
}

const STATUS_NAME: Record<FileStatus, string> = {
  A: "Added",
  M: "Modified",
  D: "Deleted",
  R: "Renamed",
  C: "Copied",
  T: "Type changed",
};

const KIND_NAME: Record<FileKind, string> = {
  file: "file",
  exec: "executable",
  symlink: "symbolic link",
  submodule: "submodule",
};

export function fileTitle(f: ChangedFile): string {
  let t = `${STATUS_NAME[f.status]}: ${f.path}`;
  if (f.oldPath !== undefined) t += ` (from ${f.oldPath})`;
  if (f.oldKind && f.newKind && f.oldKind !== f.newKind) {
    t += ` (${KIND_NAME[f.oldKind]} → ${KIND_NAME[f.newKind]})`;
  }
  if (f.pathBytes || f.oldPathBytes) t += " (name is not UTF-8)";
  return t;
}

// The commit tab filter: a case-insensitive substring of the display path.
export function filterFiles(files: readonly ChangedFile[], filter: string): readonly ChangedFile[] {
  const q = filter.trim().toLowerCase();
  if (!q) return files;
  return files.filter((f) => f.path.toLowerCase().includes(q));
}

export const NO_FOLDERS: ReadonlySet<string> = new Set();

// The file rows that a user sees: while a filter is set, every folder with a match is open.
export function visibleFileRows(
  files: readonly ChangedFile[],
  collapsed: ReadonlySet<string>,
  filter: string,
): FileRow[] {
  const shown = filterFiles(files, filter);
  return buildFileRows(shown, shown === files ? collapsed : NO_FOLDERS);
}

export function firstFileKey(files: readonly ChangedFile[]): string | null {
  const first = buildFileRows(files, NO_FOLDERS).find((r) => r.type === "file");
  return first ? first.key : null;
}
