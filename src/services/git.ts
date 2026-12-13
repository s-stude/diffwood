import { invoke } from "@tauri-apps/api/core";
import {
  APP_ERROR_CODES,
  type AppError,
  type CommitDetails,
  type CommitPage,
  type DetailsSlot,
  type FileDiff,
  type HistorySession,
  type PathArg,
  type RangeArg,
  type Ref,
  type RepositoryInfo,
  type SessionId,
} from "./types";
import { PRODUCT_NAME } from "../app/product";

export function toAppError(
  err: unknown,
  fallback = `${PRODUCT_NAME} could not open the repository.`,
): AppError {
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
    message: fallback,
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

async function call<T>(cmd: string, args: Record<string, unknown>, fallback: string): Promise<T> {
  try {
    return await invoke<T>(cmd, args);
  } catch (err) {
    throw toAppError(err, fallback);
  }
}

export function getRepositoryInfo(root: string): Promise<RepositoryInfo> {
  return call("get_repository_info", { root }, `${PRODUCT_NAME} could not read the repository.`);
}

export function getBranches(root: string): Promise<Ref[]> {
  return call("get_branches", { root }, `${PRODUCT_NAME} could not list the branches.`);
}

export function historyEpoch(): Promise<number> {
  return call("history_epoch", {}, `${PRODUCT_NAME} could not start the history.`);
}

export function startHistory(
  intent: SessionId,
  root: string,
  rev: string,
): Promise<HistorySession> {
  return call(
    "start_history",
    { epoch: intent.epoch, seq: intent.seq, root, rev },
    `${PRODUCT_NAME} could not load the history.`,
  );
}

export function getCommits(session: SessionId, cursor: number, limit: number): Promise<CommitPage> {
  return call(
    "get_commits",
    { session, cursor, limit },
    `${PRODUCT_NAME} could not load the history.`,
  );
}

export function closeHistory(intent: SessionId): Promise<void> {
  return call(
    "close_history",
    { epoch: intent.epoch, seq: intent.seq },
    `${PRODUCT_NAME} could not stop the history.`,
  );
}

export function getCommitDetails(
  slot: DetailsSlot,
  intent: SessionId,
  root: string,
  oid: string,
  parent: string | null,
  range?: RangeArg,
): Promise<CommitDetails> {
  return call(
    "get_commit_details",
    { slot, epoch: intent.epoch, seq: intent.seq, root, oid, parent, ...(range ? { range } : {}) },
    `${PRODUCT_NAME} could not read the commit.`,
  );
}

export function closeDetails(slot: DetailsSlot, intent: SessionId): Promise<void> {
  return call(
    "close_details",
    { slot, epoch: intent.epoch, seq: intent.seq },
    `${PRODUCT_NAME} could not stop reading the commit.`,
  );
}

export function getFileDiff(
  intent: SessionId,
  root: string,
  oid: string,
  parent: string | null,
  path: PathArg,
  oldPath: PathArg | null,
  range = false,
): Promise<FileDiff> {
  return call(
    "get_file_diff",
    {
      epoch: intent.epoch,
      seq: intent.seq,
      root,
      oid,
      parent,
      path,
      oldPath,
      ...(range ? { range: true } : {}),
    },
    `${PRODUCT_NAME} could not read the file.`,
  );
}

export function closeFileDiff(intent: SessionId): Promise<void> {
  return call(
    "close_file_diff",
    { epoch: intent.epoch, seq: intent.seq },
    `${PRODUCT_NAME} could not stop reading the file.`,
  );
}

async function devCall<T>(cmd: string, args: Record<string, unknown>, fallback: T): Promise<T> {
  try {
    return (await invoke<T>(cmd, args)) ?? fallback;
  } catch {
    return fallback;
  }
}

export function devOpenPath(): Promise<string | null> {
  return devCall<string | null>("dev_open_path", {}, null);
}

export type DevAutoScroll =
  | { mode: "end" | "sweep" | "details" }
  | { mode: "step"; steps: number; open: boolean }
  | { mode: "tab"; row: number; file: number; then: "back" | "close" | "step" | null }
  | { mode: "diffs"; row: number; moves: number; slow: boolean; pause: boolean }
  | { mode: "tabs"; rows: number[]; file: number; line: number; close: boolean }
  | { mode: "tabs-max"; count: number }
  | { mode: "parent"; row: number; parent: number | null }
  | { mode: "limit"; row: number; file: number }
  | { mode: "menu"; event: string }
  | { mode: "range"; from: number; to: number; open: boolean }
  | null;

export async function devAutoScroll(): Promise<DevAutoScroll> {
  const mode = await devCall<string | null>("dev_autoscroll", {}, null);
  if (mode === "end" || mode === "sweep" || mode === "details") return { mode };
  const diffs = /^diffs:(\d+)(?::(\d+))?(:slow)?(:pause)?$/.exec(mode ?? "");
  if (diffs) {
    return {
      mode: "diffs",
      row: Number(diffs[1]),
      moves: Number(diffs[2] ?? 100),
      slow: !!diffs[3],
      pause: !!diffs[4],
    };
  }
  const range = /^range:(\d+):(\d+)(:open)?$/.exec(mode ?? "");
  if (range) {
    return { mode: "range", from: Number(range[1]), to: Number(range[2]), open: !!range[3] };
  }
  const menu = /^menu:([a-z-]+)$/.exec(mode ?? "");
  if (menu) return { mode: "menu", event: menu[1] };
  const limit = /^limit:(\d+):(\d+)$/.exec(mode ?? "");
  if (limit) return { mode: "limit", row: Number(limit[1]), file: Number(limit[2]) };
  const parent = /^parent:(\d+)(?::(\d+))?$/.exec(mode ?? "");
  if (parent) {
    return { mode: "parent", row: Number(parent[1]), parent: parent[2] ? Number(parent[2]) : null };
  }
  const max = /^tabs-max:(\d+)$/.exec(mode ?? "");
  if (max) return { mode: "tabs-max", count: Number(max[1]) };
  const many = /^tabs:(\d+(?:,\d+)*)(?::(\d+))?(?::(\d+))?(:close)?$/.exec(mode ?? "");
  if (many) {
    return {
      mode: "tabs",
      rows: many[1].split(",").map(Number),
      file: Number(many[2] ?? 0),
      line: Number(many[3] ?? 200),
      close: !!many[4],
    };
  }
  const tab = /^tab:(\d+)(?::(\d+))?(?::(back|close|step))?$/.exec(mode ?? "");
  if (tab) {
    const then = tab[3] === "back" || tab[3] === "close" || tab[3] === "step" ? tab[3] : null;
    return { mode: "tab", row: Number(tab[1]), file: Number(tab[2] ?? 0), then };
  }
  const step = /^step(-closed)?(?::(\d+))?$/.exec(mode ?? "");
  if (!step) return null;
  return { mode: "step", steps: step[2] ? Number(step[2]) : 300, open: !step[1] };
}

// Sends the event of the "Close Tab" menu item from Rust (dev mode `tabs:…:close`).
export function devCloseTab(): Promise<null> {
  return devCall("dev_close_tab", {}, null);
}

export function thirdPartyNotices(): Promise<string> {
  return call("third_party_notices", {}, "The notices could not be read.");
}

// Sends the event of a menu item from Rust (dev mode `menu:<event>`).
export function devMenuEvent(event: string): Promise<null> {
  return devCall("dev_menu_event", { event }, null);
}

// GITVIEW_KEYLOG=1: the key log of the commit view (dev options only).
export function devKeyLog(): Promise<boolean> {
  return devCall("dev_keylog", {}, false);
}

export function devLog(line: string): void {
  void devCall("dev_log", { line }, null);
}

// GITVIEW_PREFS=set|log (dev options only, M6 Task 2 real-plugin check).
export function devPrefsMode(): Promise<"set" | "log" | null> {
  return devCall("dev_prefs_mode", {}, null);
}

export function devExit(): Promise<null> {
  return devCall("dev_exit", {}, null);
}

export function devRefreshSeconds(): Promise<number> {
  return devCall("dev_refresh_seconds", {}, 0);
}
