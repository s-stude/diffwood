import type { DiffSide, FileDiff, FileKind, FileStatus, TextEncoding } from "./types";

// Text helpers of the diff view (docs/plans/completed/m5a-diff.md, Design → Commit view).

// Monaco picks one EOL per model by majority, so both sides go in as LF.
export function toLF(text: string): string {
  return text.replace(/\r\n?/g, "\n");
}

export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export type EolKind = "none" | "crlf" | "lf" | "cr" | "mixed";

const EOL_NAME: Record<EolKind, string> = {
  none: "none",
  crlf: "CRLF",
  lf: "LF",
  cr: "CR",
  mixed: "mixed",
};

export function eolKind(text: string): EolKind {
  const crlf = (text.match(/\r\n/g) ?? []).length;
  const cr = (text.match(/\r(?!\n)/g) ?? []).length;
  const lf = (text.match(/(?<!\r)\n/g) ?? []).length;
  const kinds = [crlf && "crlf", lf && "lf", cr && "cr"].filter(Boolean) as EolKind[];
  if (kinds.length === 0) return "none";
  return kinds.length === 1 ? kinds[0] : "mixed";
}

const ENCODING_NAME: Record<TextEncoding, string> = {
  "utf-8": "UTF-8",
  "utf-8-bom": "UTF-8 with BOM",
  "utf-16le": "UTF-16LE",
  "utf-16be": "UTF-16BE",
  "windows-1252": "Windows-1252",
};

const KIND_NAME: Record<FileKind, string> = {
  file: "file",
  exec: "executable",
  symlink: "symbolic link",
  submodule: "submodule",
};

// The notice rows above the editor (docs/plans/completed/m5a-diff.md, Design → Commit view). Monaco gets LF
// text and compares line contents, so line endings, encodings, modes and "no change" are said here.
export function diffNotices(diff: FileDiff, status: FileStatus): string[] {
  if (diff.state !== "text") return [];
  const { old, new: now } = diff;
  return [...contentNotices(old, now, status), ...encodingNotices(old, now)];
}

function contentNotices(old: DiffSide | null, now: DiffSide | null, status: FileStatus): string[] {
  if (!old || !now) {
    const side = old ?? now;
    if (side && side.text === "" && side.kind !== "submodule") {
      return [old ? "Empty file deleted" : "Empty file added"];
    }
    return [];
  }
  const a = old.text ?? "";
  const b = now.text ?? "";
  if (a === b) {
    if (encodingOf(old) !== encodingOf(now)) return [];
    if (old.kind !== now.kind) {
      return [`Only the file mode changed: ${KIND_NAME[old.kind]} → ${KIND_NAME[now.kind]}`];
    }
    if (status === "R" || status === "C") return ["Renamed without changes"];
    return ["No text changes"];
  }
  const ka = eolKind(a);
  const kb = eolKind(b);
  if (toLF(a) === toLF(b)) return [`Only line endings changed: ${EOL_NAME[ka]} → ${EOL_NAME[kb]}`];
  if (ka === "mixed" || kb === "mixed") return ["Mixed line endings (shown as LF)"];
  if (ka !== "none" && kb !== "none" && ka !== kb) {
    return [`Line endings also changed: ${EOL_NAME[ka]} → ${EOL_NAME[kb]}`];
  }
  return [];
}

// The encoding notices hold for every case above, also an added, deleted or unchanged file.
function encodingNotices(old: DiffSide | null, now: DiffSide | null): string[] {
  const ea = encodingOf(old);
  const eb = encodingOf(now);
  if (ea !== null && eb !== null && ea !== eb) {
    const same = (old?.text ?? "") === (now?.text ?? "");
    return [
      same
        ? `Only the encoding changed: ${ENCODING_NAME[ea]} → ${ENCODING_NAME[eb]}`
        : `Encoding changed: ${ENCODING_NAME[ea]} → ${ENCODING_NAME[eb]}`,
    ];
  }
  const e = ea ?? eb;
  if (e === "windows-1252") return [NOT_UTF8];
  if (e === "utf-16le" || e === "utf-16be") return [`Decoded from ${ENCODING_NAME[e]}`];
  return [];
}

const NOT_UTF8 = "Shown as Windows-1252: the file is not valid UTF-8";

function encodingOf(side: DiffSide | null): TextEncoding | null {
  return side?.encoding ?? null;
}
