import type { SessionId } from "./types";

export type IntentDeps = {
  historyEpoch: () => Promise<number>;
  closeHistory: (intent: SessionId) => Promise<void>;
};

export type Intents = { next: () => Promise<SessionId> };

// One epoch per page load (see docs/plans/m2-history.md, Intents). The first call gets the
// epoch and claims it with close_history(epoch, 0) before any other history call is sent.
// The claim cancels the work of a page that was reloaded. Sequence numbers only grow.
export function createIntents(deps: IntentDeps): Intents {
  let epoch: Promise<number> | null = null;
  let seq = 0;
  const claim = async () => {
    const e = await deps.historyEpoch();
    await deps.closeHistory({ epoch: e, seq: 0 }).catch(() => undefined);
    return e;
  };
  return {
    next: async () => {
      if (!epoch) {
        epoch = claim();
        epoch.catch(() => {
          epoch = null;
        });
      }
      const e = await epoch;
      seq += 1;
      return { epoch: e, seq };
    },
  };
}
