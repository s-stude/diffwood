import { describe, expect, it, vi } from "vitest";
import type { RepositoryInfo } from "../services/types";
import { createAppStore, type Deps } from "./store";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));
vi.mock("@tauri-apps/plugin-dialog", () => ({ open: vi.fn() }));

const repo = (root: string): RepositoryInfo => ({
  root,
  name: root.split("/").pop() ?? root,
  head: { kind: "branch", name: "main", unborn: false },
});

function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function store(over: Partial<Deps> = {}) {
  return createAppStore({
    openRepository: async (p) => repo(p),
    chooseFolder: async () => null,
    ...over,
  });
}

describe("app store", () => {
  it("opens a repository", async () => {
    const s = store();
    expect(await s.getState().openPath("/r/a")).toBe(true);
    expect(s.getState().screen).toBe("repository");
    expect(s.getState().repository?.root).toBe("/r/a");
    expect(s.getState().busy).toBe(false);
  });

  it.each([
    "not_a_repository",
    "path_not_found",
    "not_a_directory",
    "permission_denied",
    "dubious_ownership",
    "bare_repository",
    "partial_clone_unsupported",
    "git_not_found",
    "git_unusable",
    "git_failed",
  ] as const)("shows %s on the Welcome screen", async (code) => {
    const s = store({
      openRepository: async () => Promise.reject({ code, message: `msg ${code}` }),
    });
    expect(await s.getState().openPath("/x")).toBe(false);
    expect(s.getState().screen).toBe("welcome");
    expect(s.getState().welcomeError).toEqual({ code, message: `msg ${code}` });
  });

  it("maps an unknown rejection to git_failed", async () => {
    const s = store({ openRepository: async () => Promise.reject("boom") });
    await s.getState().openPath("/x");
    expect(s.getState().welcomeError?.code).toBe("git_failed");
    expect(s.getState().welcomeError?.detail).toBe("boom");
  });

  it("does nothing when the dialog is cancelled", async () => {
    const openRepository = vi.fn(async (p: string) => repo(p));
    const s = store({ openRepository, chooseFolder: async () => null });
    await s.getState().chooseAndOpen();
    expect(openRepository).not.toHaveBeenCalled();
    expect(s.getState().screen).toBe("welcome");
  });

  it("opens the folder picked in the dialog", async () => {
    const s = store({ chooseFolder: async () => "/r/picked" });
    await s.getState().chooseAndOpen();
    expect(s.getState().repository?.root).toBe("/r/picked");
  });

  it("uses only the latest request when two opens finish in reverse order", async () => {
    const first = deferred<RepositoryInfo>();
    const second = deferred<RepositoryInfo>();
    const queue = [first, second];
    const s = store({ openRepository: () => queue.shift()!.promise });
    const p1 = s.getState().openPath("/r/one");
    const p2 = s.getState().openPath("/r/two");
    second.resolve(repo("/r/two"));
    expect(await p2).toBe(true);
    first.resolve(repo("/r/one"));
    expect(await p1).toBe(false);
    expect(s.getState().repository?.root).toBe("/r/two");
  });

  it("ignores an error from an older request", async () => {
    const first = deferred<RepositoryInfo>();
    const queue = [first.promise, Promise.resolve(repo("/r/two"))];
    const s = store({ openRepository: () => queue.shift()! });
    const p1 = s.getState().openPath("/r/one");
    await s.getState().openPath("/r/two");
    first.reject({ code: "path_not_found", message: "gone" });
    await p1;
    expect(s.getState().repository?.root).toBe("/r/two");
    expect(s.getState().welcomeError).toBeNull();
    expect(s.getState().switchError).toBeNull();
  });

  it("keeps the current repository when a switch fails", async () => {
    let fail = false;
    const s = store({
      openRepository: async (p) =>
        fail ? Promise.reject({ code: "not_a_repository", message: "no" }) : repo(p),
    });
    await s.getState().openPath("/r/a");
    fail = true;
    await s.getState().openPath("/r/b");
    expect(s.getState().repository?.root).toBe("/r/a");
    expect(s.getState().screen).toBe("repository");
    expect(s.getState().switchError?.code).toBe("not_a_repository");
    expect(s.getState().welcomeError).toBeNull();
    s.getState().dismissSwitchError();
    expect(s.getState().switchError).toBeNull();
  });
});
