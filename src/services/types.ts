// Mirrors the serde types in src-tauri/src/git/repo.rs and src-tauri/src/error.rs.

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
] as const;

export type AppErrorCode = (typeof APP_ERROR_CODES)[number];

export type AppError = { code: AppErrorCode; message: string; detail?: string };
