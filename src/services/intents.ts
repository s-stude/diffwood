import type { DetailsSlot, SessionId } from "./types";

export type IntentDeps = {
  historyEpoch: () => Promise<number>;
  closeHistory: (intent: SessionId) => Promise<void>;
  closeDetails: (slot: DetailsSlot, intent: SessionId) => Promise<void>;
  closeFileDiff: (intent: SessionId) => Promise<void>;
};

export type Intents = { claim: () => Promise<number>; next: () => Promise<SessionId> };

// One epoch per page load (see docs/plans/completed/m2-history.md, Intents). `claim()` gets the epoch
// and sends close_history, close_details (drawer and tab) and close_file_diff with (epoch, 0),
// which cancel the work of a page that was reloaded. The
// app calls it once at start, also when it never shows history; `next()` waits for the same
// claim, so no other history call is sent before it. Sequence numbers only grow.
export function createIntents(deps: IntentDeps): Intents {
  let epoch: Promise<number> | null = null;
  let seq = 0;
  const claim = () => {
    if (!epoch) {
      epoch = (async () => {
        const e = await deps.historyEpoch();
        const zero = { epoch: e, seq: 0 };
        await Promise.all([
          deps.closeHistory(zero).catch(() => undefined),
          deps.closeDetails("drawer", zero).catch(() => undefined),
          deps.closeDetails("tab", zero).catch(() => undefined),
          deps.closeFileDiff(zero).catch(() => undefined),
        ]);
        return e;
      })();
      epoch.catch(() => {
        epoch = null;
      });
    }
    return epoch;
  };
  return {
    claim,
    next: async () => {
      const e = await claim();
      seq += 1;
      return { epoch: e, seq };
    },
  };
}
