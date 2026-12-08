import type { DetailsDeps } from "./details";
import type { FileDiffDeps } from "./fileDiff";

// Counts of get_commit_details calls, for the dev step measurement (docs/plans/completed/m4-details.md,
// Measurements). A call is "cancelled" when the backend answered `cancelled`.
export const detailsCalls = { started: 0, finished: 0, cancelled: 0, failed: 0 };

export function countedDetails(
  get: DetailsDeps["getCommitDetails"],
): DetailsDeps["getCommitDetails"] {
  return async (...args) => {
    detailsCalls.started++;
    try {
      const d = await get(...args);
      detailsCalls.finished++;
      return d;
    } catch (err) {
      const code = (err as { code?: string } | null)?.code;
      if (code === "cancelled") detailsCalls.cancelled++;
      else detailsCalls.failed++;
      throw err;
    }
  };
}

// The same counts for get_file_diff (docs/plans/completed/m5a-diff.md, Measurements).
// `startedAt` / `settledAt` are performance.now() of the last call's start and end (M5b limits).
export const fileDiffCalls = {
  started: 0,
  finished: 0,
  cancelled: 0,
  failed: 0,
  startedAt: 0,
  settledAt: 0,
};

export function countedFileDiff(get: FileDiffDeps["getFileDiff"]): FileDiffDeps["getFileDiff"] {
  return async (...args) => {
    fileDiffCalls.started++;
    fileDiffCalls.startedAt = performance.now();
    try {
      const d = await get(...args);
      fileDiffCalls.finished++;
      return d;
    } catch (err) {
      const code = (err as { code?: string } | null)?.code;
      if (code === "cancelled") fileDiffCalls.cancelled++;
      else fileDiffCalls.failed++;
      throw err;
    } finally {
      fileDiffCalls.settledAt = performance.now();
    }
  };
}
