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
