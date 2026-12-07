import type { SessionId } from "./types";

export type IntentDeps = {
  historyEpoch: () => Promise<number>;
  closeHistory: (intent: SessionId) => Promise<void>;
  closeDetails: (intent: SessionId) => Promise<void>;
};

export type Intents = { claim: () => Promise<number>; next: () => Promise<SessionId> };

// One epoch per page load (see docs/plans/m2-history.md, Intents). `claim()` gets the epoch
// and sends close_history(epoch, 0) and close_details(epoch, 0), which cancel the work of a
// page that was reloaded. The
// app calls it once at start, also when it never shows history; `next()` waits for the same
// claim, so no other history call is sent before it. Sequence numbers only grow.
export function createIntents(deps: IntentDeps): Intents {
  let epoch: Promise<number> | null = null;
  let seq = 0;
  const claim = () => {
    if (!epoch) {
      epoch = (async () => {
        const e = await deps.historyEpoch();
        await Promise.all([
          deps.closeHistory({ epoch: e, seq: 0 }).catch(() => undefined),
          deps.closeDetails({ epoch: e, seq: 0 }).catch(() => undefined),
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
