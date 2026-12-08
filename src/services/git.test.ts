import { describe, expect, it, vi } from "vitest";
import { toAppError } from "./git";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

describe("toAppError", () => {
  it("keeps a valid AppError", () => {
    expect(toAppError({ code: "bare_repository", message: "bare", detail: "x" })).toEqual({
      code: "bare_repository",
      message: "bare",
      detail: "x",
    });
  });

  it("keeps the M4 codes", () => {
    for (const code of ["commit_not_found", "cancelled"]) {
      expect(toAppError({ code, message: "m" }).code).toBe(code);
    }
  });

  it("maps unknown codes and values to git_failed", () => {
    expect(toAppError({ code: "nope", message: "m" }).code).toBe("git_failed");
    expect(toAppError(new Error("e")).code).toBe("git_failed");
    expect(toAppError(undefined).code).toBe("git_failed");
  });
});

describe("commands", () => {
  it("sends the slot, the file paths and the intent", async () => {
    const { invoke } = await import("@tauri-apps/api/core");
    const mock = vi.mocked(invoke);
    mock.mockResolvedValue(undefined);
    const { closeDetails, closeFileDiff, getCommitDetails, getFileDiff } = await import("./git");
    const i = { epoch: 2, seq: 5 };
    await getCommitDetails("tab", i, "/r", "a", null);
    await closeDetails("drawer", i);
    await getFileDiff(i, "/r", "a", "b", { text: "x", bytes: "78" }, null);
    await closeFileDiff(i);
    expect(mock.mock.calls).toEqual([
      ["get_commit_details", { slot: "tab", epoch: 2, seq: 5, root: "/r", oid: "a", parent: null }],
      ["close_details", { slot: "drawer", epoch: 2, seq: 5 }],
      [
        "get_file_diff",
        {
          epoch: 2,
          seq: 5,
          root: "/r",
          oid: "a",
          parent: "b",
          path: { text: "x", bytes: "78" },
          oldPath: null,
        },
      ],
      ["close_file_diff", { epoch: 2, seq: 5 }],
    ]);
  });
});

describe("devAutoScroll", () => {
  it("parses the diffs mode with :slow and :pause", async () => {
    const { invoke } = await import("@tauri-apps/api/core");
    const mock = vi.mocked(invoke);
    const { devAutoScroll } = await import("./git");
    const parse = async (mode: string) => {
      mock.mockResolvedValueOnce(mode);
      return devAutoScroll();
    };
    expect(await parse("diffs:0:200:slow:pause")).toEqual({
      mode: "diffs",
      row: 0,
      moves: 200,
      slow: true,
      pause: true,
    });
    expect(await parse("diffs:1")).toEqual({
      mode: "diffs",
      row: 1,
      moves: 100,
      slow: false,
      pause: false,
    });
    expect(await parse("diffs:1:pause:slow")).toBeNull();
  });
});
