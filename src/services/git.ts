import { invoke } from "@tauri-apps/api/core";
import { APP_ERROR_CODES, type AppError, type RepositoryInfo } from "./types";

export function toAppError(err: unknown): AppError {
  if (typeof err === "object" && err !== null) {
    const e = err as Record<string, unknown>;
    if (
      typeof e.code === "string" &&
      (APP_ERROR_CODES as readonly string[]).includes(e.code) &&
      typeof e.message === "string"
    ) {
      return {
        code: e.code as AppError["code"],
        message: e.message,
        ...(typeof e.detail === "string" ? { detail: e.detail } : {}),
      };
    }
  }
  return {
    code: "git_failed",
    message: "GitView could not open the repository.",
    detail: String(err),
  };
}

export async function openRepository(path: string): Promise<RepositoryInfo> {
  try {
    return await invoke<RepositoryInfo>("open_repository", { path });
  } catch (err) {
    throw toAppError(err);
  }
}
