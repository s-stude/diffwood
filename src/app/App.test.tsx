// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";

const invoke = vi.hoisted(() =>
  vi.fn(async (cmd: string, args?: unknown) => {
    void args;
    if (cmd === "history_epoch") return 7;
    if (cmd === "dev_open_path") return null;
    if (cmd === "dev_refresh_seconds") return 0;
    return undefined;
  }),
);

vi.mock("@tauri-apps/api/core", () => ({ invoke }));
vi.mock("@tauri-apps/api/path", () => ({ homeDir: async () => "/Users/me" }));
vi.mock("@tauri-apps/plugin-dialog", () => ({ open: vi.fn() }));
vi.mock("@tauri-apps/plugin-store", () => ({
  LazyStore: class {
    async get() {
      return undefined;
    }
    async set() {}
    async save() {}
  },
}));

afterEach(cleanup);

describe("App start", () => {
  it("claims the history epoch once with no repository open", async () => {
    const { default: App } = await import("./App");
    render(<App />);
    await new Promise((r) => setTimeout(r, 10));
    const calls = invoke.mock.calls.map(([cmd, args]) => [cmd, args]);
    expect(calls.filter(([c]) => c === "history_epoch")).toHaveLength(1);
    expect(calls.filter(([c]) => c === "close_history")).toEqual([
      ["close_history", { epoch: 7, seq: 0 }],
    ]);
    expect(calls.some(([c]) => c === "open_repository")).toBe(false);
  });
});
