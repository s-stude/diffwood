// Mirrors the serde types in src-tauri/src/git/{repo,refs,history}.rs and src-tauri/src/error.rs.

export type Head =
  { kind: "branch"; name: string; unborn: boolean } | { kind: "detached"; oid: string };

export type RepositoryInfo = { root: string; name: string; head: Head };

export const APP_ERROR_CODES = [
  "git_not_found",
  "git_unusable",
  "path_not_found",
  "not_a_directory",
  "permission_denied",
  "not_a_repository",
  "dubious_ownership",
  "bare_repository",
  "partial_clone_unsupported",
  "git_failed",
  "git_timeout",
  "output_too_large",
  "ref_not_found",
  "history_session_expired",
  "history_busy",
  "history_changed",
  "commit_not_found",
  "range_invalid",
  "cancelled",
] as const;

export type AppErrorCode = (typeof APP_ERROR_CODES)[number];

export type AppError = { code: AppErrorCode; message: string; detail?: string };

export type RefKind = "local" | "remote" | "tag";

export type Ref = { full: string; name: string; kind: RefKind; target: string | null };

export type Commit = {
  oid: string;
  parents: string[];
  author: string;
  time: number;
  subject: string;
  boundary?: true;
};

export type CommitPage = { commits: Commit[]; done: boolean };

export type SessionId = { epoch: number; seq: number };

export type HistorySession = { session: SessionId; oid: string };

export type FileKind = "file" | "exec" | "symlink" | "submodule";

export type FileStatus = "A" | "M" | "D" | "R" | "C" | "T";

// `path` is display text; a path that is not UTF-8 also has its bytes in hex (`pathBytes`),
// which identify the file (three different names can decode to the same text).
export type ChangedFile = {
  status: FileStatus;
  path: string;
  oldPath?: string;
  similarity?: number;
  oldKind?: FileKind;
  newKind?: FileKind;
  additions: number | null;
  deletions: number | null;
  binary?: true;
  pathBytes?: string;
  oldPathBytes?: string;
};

export type Person = { name: string; email: string; time: number };

export type DetailsNote = "renames_skipped" | "lines_unavailable";

export type CommitDetails = {
  oid: string;
  parents: string[];
  author: Person;
  committer: Person;
  message: string;
  base: string | null;
  boundary?: true;
  files: ChangedFile[];
  totalFiles: number;
  additions: number | null;
  deletions: number | null;
  notes: DetailsNote[];
};

// `bytes` = `ChangedFile.pathBytes` (hex) for a path that is not UTF-8.
export type PathArg = { text: string; bytes?: string };

export type TextEncoding = "utf-8" | "utf-8-bom" | "utf-16le" | "utf-16be" | "windows-1252";

export type DiffSide = {
  oid: string;
  kind: FileKind;
  // null: submodule, or object missing
  size: number | null;
  text?: string;
  encoding?: TextEncoding;
  // Set with the state `too_many_lines`: the side's lines as the editor counts them.
  lines?: number;
};

export type FileDiffState = "text" | "binary" | "too_large" | "too_many_lines" | "unavailable";

// `old` null: the side does not exist (added file, root commit); `new` null: deleted file.
export type FileDiff = {
  state: FileDiffState;
  old: DiffSide | null;
  new: DiffSide | null;
};

// The request slot of a details read: the drawer of the history, or the commit tab.
export type DetailsSlot = "drawer" | "tab";

// A commit range of adjacent History rows (src-tauri/src/git/details.rs `RangeArg`): the selected
// OIDs newest first, `oldest` the last one.
export type RangeArg = { oldest: string; commits: string[] };
