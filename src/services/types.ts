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
