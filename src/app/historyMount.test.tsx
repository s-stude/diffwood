// @vitest-environment happy-dom
import { StrictMode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, renderHook } from "@testing-library/react";
import type { RepositoryInfo, SessionId } from "../services/types";
import { currentHistory } from "./currentHistory";
import type { HistoryDeps } from "./history";
import { useHistoryStore } from "./historyMount";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));
vi.mock("@tauri-apps/plugin-dialog", () => ({ open: vi.fn() }));
vi.mock("@tauri-apps/plugin-store", () => ({ LazyStore: vi.fn() }));

afterEach(cleanup);

const repo: RepositoryInfo = {
  root: "/r/a",
  name: "a",
  head: { kind: "branch", name: "main", unborn: false },
};

function deps() {
  let seq = 0;
  const closes: SessionId[] = [];
  const loads: number[] = [];
  const d: HistoryDeps = {
    getBranches: () => {
      loads.push(loads.length);
      return new Promise(() => undefined);
    },
    getRepositoryInfo: () => new Promise(() => undefined),
    startHistory: () => new Promise(() => undefined),
    getCommits: () => new Promise(() => undefined),
    closeHistory: async (i) => {
      closes.push(i);
    },
    nextIntent: async () => ({ epoch: 1, seq: ++seq }),
    setRepositoryInfo: () => undefined,
  };
  return { d, closes, loads };
}

describe("useHistoryStore", () => {
  it("StrictMode setup → cleanup → setup keeps one live store; the first is disposed", async () => {
    const { d, closes, loads } = deps();
    const { result, unmount } = renderHook(() => useHistoryStore(repo, 1, d), {
      wrapper: StrictMode,
    });
    await Promise.resolve();
    expect(loads).toHaveLength(2);
    expect(closes).toHaveLength(1);
    const live = currentHistory.getState().store;
    expect(live).not.toBeNull();
    expect(result.current).toBe(live);
    unmount();
    await Promise.resolve();
    expect(currentHistory.getState().store).toBeNull();
    expect(closes).toHaveLength(2);
  });

  it("returns no store that belongs to another root#openedId", () => {
    const { d } = deps();
    const first = renderHook(() => useHistoryStore(repo, 1, d));
    const stale = first.result.current;
    expect(stale).not.toBeNull();
    const other = renderHook(() => useHistoryStore(repo, 2, d));
    expect(other.result.current).not.toBe(stale);
    expect(other.result.current?.getState().openedId).toBe(2);
    expect(first.result.current).toBeNull();
  });
});
