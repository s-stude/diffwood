import { describe, expect, it, vi } from "vitest";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

describe("details deps", () => {
  it("the drawer store reads and closes the drawer slot", async () => {
    const { invoke } = await import("@tauri-apps/api/core");
    const mock = vi.mocked(invoke);
    mock.mockImplementation(async (cmd) => (cmd === "history_epoch" ? 9 : undefined));
    const { detailsDeps } = await import("./historyMount");
    const intent = await detailsDeps.nextIntent();
    await detailsDeps.getCommitDetails(intent, "/r", "a", null);
    await detailsDeps.closeDetails(intent);
    const calls = mock.mock.calls.map(([cmd, args]) => [cmd, (args as { slot?: string })?.slot]);
    expect(calls).toContainEqual(["get_commit_details", "drawer"]);
    expect(calls).toContainEqual(["close_details", "drawer"]);
    expect(calls.filter(([cmd]) => cmd === "close_details")).toEqual([
      ["close_details", "drawer"],
      ["close_details", "tab"],
      ["close_details", "drawer"],
    ]);
    expect(calls).toContainEqual(["close_file_diff", undefined]);
  });
});

describe("tab details deps", () => {
  it("the tab store reads and closes the tab slot", async () => {
    const { invoke } = await import("@tauri-apps/api/core");
    const mock = vi.mocked(invoke);
    mock.mockClear();
    mock.mockImplementation(async (cmd) => (cmd === "history_epoch" ? 9 : undefined));
    const { tabDetailsDeps } = await import("./historyMount");
    const intent = await tabDetailsDeps.nextIntent();
    await tabDetailsDeps.getCommitDetails(intent, "/r", "a", "b");
    await tabDetailsDeps.closeDetails(intent);
    const calls = mock.mock.calls.map(([cmd, args]) => [cmd, (args as { slot?: string })?.slot]);
    expect(calls).toEqual([
      ["get_commit_details", "tab"],
      ["close_details", "tab"],
    ]);
  });
});

describe("range details deps (docs/plans/completed/multi-commit-diff.md, Task 3)", () => {
  it("both slots send the range to invoke", async () => {
    const { invoke } = await import("@tauri-apps/api/core");
    const mock = vi.mocked(invoke);
    mock.mockClear();
    mock.mockImplementation(async (cmd) => (cmd === "history_epoch" ? 9 : undefined));
    const { detailsDeps, tabDetailsDeps, fileDiffDeps } = await import("./historyMount");
    const range = { oldest: "b", commits: ["a", "b"] };
    const intent = await detailsDeps.nextIntent();
    await detailsDeps.getCommitDetails(intent, "/r", "a", "p", range);
    await tabDetailsDeps.getCommitDetails(intent, "/r", "a", "p", range);
    await fileDiffDeps.getFileDiff(intent, "/r", "a", "p", { text: "f" }, null, true);
    const sent = mock.mock.calls
      .filter(([cmd]) => cmd === "get_commit_details" || cmd === "get_file_diff")
      .map(([cmd, args]) => [
        cmd,
        (args as { slot?: string }).slot,
        (args as { range?: unknown }).range,
      ]);
    expect(sent).toEqual([
      ["get_commit_details", "drawer", range],
      ["get_commit_details", "tab", range],
      ["get_file_diff", undefined, true],
    ]);
  });
});
