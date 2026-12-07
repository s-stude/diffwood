// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createHistoryStore, type HistoryDeps } from "../app/history";
import RefreshButton from "./RefreshButton";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

afterEach(cleanup);

const never = () => new Promise<never>(() => undefined);

describe("RefreshButton", () => {
  it("is disabled without a history store", () => {
    render(<RefreshButton store={null} />);
    expect((screen.getByTitle("Refresh (⌘R)") as HTMLButtonElement).disabled).toBe(true);
  });

  it("refreshes the store and is disabled while refs load", () => {
    const deps: HistoryDeps = {
      getBranches: never,
      getRepositoryInfo: vi.fn(never),
      startHistory: never,
      getCommits: never,
      closeHistory: async () => undefined,
      nextIntent: async () => ({ epoch: 1, seq: 1 }),
      setRepositoryInfo: () => undefined,
    };
    const store = createHistoryStore(
      "/r/a",
      1,
      { kind: "branch", name: "main", unborn: false },
      deps,
    );
    render(<RefreshButton store={store} />);
    const button = screen.getByTitle("Refresh (⌘R)") as HTMLButtonElement;
    expect(button.disabled).toBe(false);
    act(() => {
      fireEvent.click(button);
    });
    expect(deps.getRepositoryInfo).toHaveBeenCalledWith("/r/a");
    expect(button.disabled).toBe(true);
  });
});
