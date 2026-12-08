import type { DiffSide, FileDiff, FileKind, FileStatus, TextEncoding } from "./types";

// Text helpers of the diff view (docs/plans/m5a-diff.md, Design → Commit view).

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

// The notice rows above the editor (docs/plans/m5a-diff.md, Design → Commit view). Monaco gets LF
// text and compares line contents, so line endings, encodings, modes and "no change" are said here.
export function diffNotices(diff: FileDiff, status: FileStatus): string[] {
  if (diff.state !== "text") return [];
  const { old, new: now } = diff;
  if (!old || !now) {
    const side = old ?? now;
    if (side && side.text === "" && side.kind !== "submodule") {
      return [old ? "Empty file deleted" : "Empty file added"];
    }
    return encodingOf(side) === "windows-1252" ? [NOT_UTF8] : [];
  }
  const a = old.text ?? "";
  const b = now.text ?? "";
  const ea = encodingOf(old);
  const eb = encodingOf(now);
  const encodingChanged = ea !== null && eb !== null && ea !== eb;
  if (a === b) {
    if (encodingChanged) {
      return [`Only the encoding changed: ${ENCODING_NAME[ea]} → ${ENCODING_NAME[eb]}`];
    }
    if (old.kind !== now.kind) {
      return [`Only the file mode changed: ${KIND_NAME[old.kind]} → ${KIND_NAME[now.kind]}`];
    }
    if (status === "R" || status === "C") return ["Renamed without changes"];
    return ["No text changes"];
  }
  const ka = eolKind(a);
  const kb = eolKind(b);
  const notices: string[] = [];
  if (toLF(a) === toLF(b)) {
    notices.push(`Only line endings changed: ${EOL_NAME[ka]} → ${EOL_NAME[kb]}`);
  } else if (ka === "mixed" || kb === "mixed") {
    notices.push("Mixed line endings (shown as LF)");
  } else if (ka !== "none" && kb !== "none" && ka !== kb) {
    notices.push(`Line endings also changed: ${EOL_NAME[ka]} → ${EOL_NAME[kb]}`);
  }
  if (encodingChanged) {
    notices.push(`Encoding changed: ${ENCODING_NAME[ea]} → ${ENCODING_NAME[eb]}`);
  } else if (ea === "windows-1252") {
    notices.push(NOT_UTF8);
  } else if (ea === "utf-16le" || ea === "utf-16be") {
    notices.push(`Decoded from ${ENCODING_NAME[ea]}`);
  }
  return notices;
}

const NOT_UTF8 = "Shown as Windows-1252: the file is not valid UTF-8";

function encodingOf(side: DiffSide | null): TextEncoding | null {
  return side?.encoding ?? null;
}
