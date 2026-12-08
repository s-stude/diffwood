import { describe, expect, it } from "vitest";
import { createIntents } from "./intents";
import type { DetailsSlot, SessionId } from "./types";

describe("intents", () => {
  it("sends no history call before the epoch returns and the claim is sent", async () => {
    const log: string[] = [];
    let release!: (e: number) => void;
    const intents = createIntents({
      historyEpoch: () => {
        log.push("epoch");
        return new Promise((r) => (release = r));
      },
      closeHistory: async (i: SessionId) => {
        log.push(`close ${i.epoch}/${i.seq}`);
      },
      closeDetails: async (slot: DetailsSlot, i: SessionId) => {
        log.push(`close ${slot} ${i.epoch}/${i.seq}`);
      },
      closeFileDiff: async (i: SessionId) => {
        log.push(`close diff ${i.epoch}/${i.seq}`);
      },
    });
    const a = intents.next().then((i) => log.push(`use ${i.epoch}/${i.seq}`));
    const b = intents.next().then((i) => log.push(`use ${i.epoch}/${i.seq}`));
    await Promise.resolve();
    expect(log).toEqual(["epoch"]);
    release(7);
    await Promise.all([a, b]);
    expect(log).toEqual([
      "epoch",
      "close 7/0",
      "close drawer 7/0",
      "close tab 7/0",
      "close diff 7/0",
      "use 7/1",
      "use 7/2",
    ]);
  });

  it("sequence numbers only grow and the epoch is asked once", async () => {
    let asked = 0;
    const intents = createIntents({
      historyEpoch: async () => ++asked,
      closeHistory: async () => undefined,
      closeDetails: async () => undefined,
      closeFileDiff: async () => undefined,
    });
    const seen: number[] = [];
    for (let i = 0; i < 5; i++) seen.push((await intents.next()).seq);
    expect(seen).toEqual([1, 2, 3, 4, 5]);
    expect(asked).toBe(1);
  });

  it("a failed claim of the epoch does not block later intents", async () => {
    const intents = createIntents({
      historyEpoch: async () => 3,
      closeHistory: async () => {
        throw new Error("x");
      },
      closeDetails: async () => {
        throw new Error("y");
      },
      closeFileDiff: async () => {
        throw new Error("z");
      },
    });
    expect(await intents.next()).toEqual({ epoch: 3, seq: 1 });
  });

  it("a failed epoch call is asked again", async () => {
    let n = 0;
    const intents = createIntents({
      historyEpoch: async () => {
        if (++n === 1) throw new Error("x");
        return 4;
      },
      closeHistory: async () => undefined,
      closeDetails: async () => undefined,
      closeFileDiff: async () => undefined,
    });
    await expect(intents.next()).rejects.toThrow();
    expect(await intents.next()).toEqual({ epoch: 4, seq: 1 });
  });
});

describe("claim", () => {
  it("claims the epoch once, also when next() follows", async () => {
    const log: string[] = [];
    const intents = createIntents({
      historyEpoch: async () => {
        log.push("epoch");
        return 2;
      },
      closeHistory: async (i: SessionId) => {
        log.push(`close ${i.epoch}/${i.seq}`);
      },
      closeDetails: async (slot: DetailsSlot, i: SessionId) => {
        log.push(`close ${slot} ${i.epoch}/${i.seq}`);
      },
      closeFileDiff: async (i: SessionId) => {
        log.push(`close diff ${i.epoch}/${i.seq}`);
      },
    });
    await Promise.all([intents.claim(), intents.claim()]);
    expect(await intents.next()).toEqual({ epoch: 2, seq: 1 });
    expect(log).toEqual([
      "epoch",
      "close 2/0",
      "close drawer 2/0",
      "close tab 2/0",
      "close diff 2/0",
    ]);
  });
});
