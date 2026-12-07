import type { DetailsDeps } from "./details";

// Counts of get_commit_details calls, for the dev step measurement (docs/plans/m4-details.md,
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
