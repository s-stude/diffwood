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
