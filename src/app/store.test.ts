import { describe, expect, it, vi } from "vitest";
import type { SettingsBackend } from "../services/settings";
import type { AppError, RepositoryInfo } from "../services/types";
import { createAppStore, type Deps } from "./store";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));
vi.mock("@tauri-apps/plugin-dialog", () => ({ open: vi.fn() }));
vi.mock("@tauri-apps/plugin-store", () => ({ LazyStore: vi.fn() }));

const repo = (root: string): RepositoryInfo => ({
  root,
  name: root.split("/").pop() ?? root,
  head: { kind: "branch", name: "main", unborn: false },
});

const err = (code: AppError["code"], message: string = code): AppError => ({ code, message });

function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function memory(
  data: Record<string, unknown> = {},
  fail: { get?: boolean; save?: boolean; getDelay?: Promise<void> } = {},
) {
  const b: SettingsBackend & { data: Record<string, unknown>; saves: number } = {
    data,
    saves: 0,
    get: async (k) => {
      if (fail.getDelay) await fail.getDelay;
      if (fail.get) throw new Error("read failed");
      return data[k];
    },
    set: async (k, v) => {
      data[k] = v;
    },
    save: async () => {
      if (fail.save) throw new Error("disk full");
      b.saves++;
    },
  };
  return b;
}

function store(over: Partial<Deps> = {}) {
  return createAppStore({
    openRepository: async (p) => repo(p),
    chooseFolder: async () => null,
    settings: memory(),
    ...over,
  });
}

async function started(over: Partial<Deps> = {}) {
  const s = store(over);
  await s.getState().startup();
  return s;
}

describe("opening", () => {
  it("opens a repository", async () => {
    const s = await started();
    expect(await s.getState().openPath("/r/a")).toBe(true);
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
    const s = await started({
      openRepository: async () => Promise.reject(err(code, `msg ${code}`)),
    });
    expect(await s.getState().openPath("/x")).toBe(false);
    expect(s.getState().repository).toBeNull();
    expect(s.getState().welcomeError).toEqual(err(code, `msg ${code}`));
  });

  it("maps an unknown rejection to git_failed", async () => {
    const s = await started({ openRepository: async () => Promise.reject("boom") });
    await s.getState().openPath("/x");
    expect(s.getState().welcomeError?.code).toBe("git_failed");
    expect(s.getState().welcomeError?.detail).toBe("boom");
  });

  it("does nothing when the dialog is cancelled", async () => {
    const openRepository = vi.fn(async (p: string) => repo(p));
    const s = await started({ openRepository });
    await s.getState().chooseAndOpen();
    expect(openRepository).not.toHaveBeenCalled();
  });

  it("opens the folder picked in the dialog", async () => {
    const s = await started({ chooseFolder: async () => "/r/picked" });
    await s.getState().chooseAndOpen();
    expect(s.getState().repository?.root).toBe("/r/picked");
  });

  it("uses only the latest request when two opens finish in reverse order", async () => {
    const first = deferred<RepositoryInfo>();
    const second = deferred<RepositoryInfo>();
    const queue = [first, second];
    const s = await started({ openRepository: () => queue.shift()!.promise });
    const p1 = s.getState().openPath("/r/one");
    const p2 = s.getState().openPath("/r/two");
    second.resolve(repo("/r/two"));
    expect(await p2).toBe(true);
    first.resolve(repo("/r/one"));
    expect(await p1).toBe(false);
    expect(s.getState().repository?.root).toBe("/r/two");
    expect(s.getState().recent).toEqual(["/r/two"]);
  });

  it("ignores an error from an older request", async () => {
    const first = deferred<RepositoryInfo>();
    const queue = [first.promise, Promise.resolve(repo("/r/two"))];
    const s = await started({ openRepository: () => queue.shift()! });
    const p1 = s.getState().openPath("/r/one");
    await s.getState().openPath("/r/two");
    first.reject(err("path_not_found"));
    await p1;
    expect(s.getState().repository?.root).toBe("/r/two");
    expect(s.getState().welcomeError).toBeNull();
    expect(s.getState().switchError).toBeNull();
  });

  it("keeps the current repository when a switch fails", async () => {
    let fail = false;
    const s = await started({
      openRepository: async (p) => (fail ? Promise.reject(err("not_a_repository")) : repo(p)),
    });
    await s.getState().openPath("/r/a");
    fail = true;
    await s.getState().openPath("/r/b");
    expect(s.getState().repository?.root).toBe("/r/a");
    expect(s.getState().switchError?.code).toBe("not_a_repository");
    expect(s.getState().welcomeError).toBeNull();
    s.getState().dismissSwitchError();
    expect(s.getState().switchError).toBeNull();
  });
});

describe("settings and startup", () => {
  it("saves recent and last repository after each open", async () => {
    const settings = memory();
    const s = await started({ settings });
    await s.getState().openPath("/r/a");
    await s.getState().openPath("/r/b");
    expect(settings.data).toEqual({ recentRepositories: ["/r/b", "/r/a"], lastRepository: "/r/b" });
  });

  it("reopens the last repository on startup", async () => {
    const s = await started({
      settings: memory({ recentRepositories: ["/r/last", "/r/old"], lastRepository: "/r/last" }),
    });
    expect(s.getState().repository?.root).toBe("/r/last");
    expect(s.getState().starting).toBe(false);
    expect(s.getState().recent).toEqual(["/r/last", "/r/old"]);
  });

  it("shows Welcome when nothing is saved", async () => {
    const s = await started();
    expect(s.getState().repository).toBeNull();
    expect(s.getState().starting).toBe(false);
  });

  it("removes a missing last repository and clears lastRepository", async () => {
    const settings = memory({
      recentRepositories: ["/r/gone", "/r/other"],
      lastRepository: "/r/gone",
    });
    const s = await started({
      settings,
      openRepository: async () => Promise.reject(err("path_not_found", "Cannot open /r/gone.")),
    });
    expect(s.getState().welcomeError?.code).toBe("path_not_found");
    expect(s.getState().recent).toEqual(["/r/other"]);
    expect(settings.data).toEqual({ recentRepositories: ["/r/other"], lastRepository: null });
  });

  it("keeps the entry when the startup error can be temporary", async () => {
    const settings = memory({ recentRepositories: ["/r/a"], lastRepository: "/r/a" });
    const s = await started({
      settings,
      openRepository: async () => Promise.reject(err("git_unusable")),
    });
    expect(s.getState().welcomeError?.code).toBe("git_unusable");
    expect(s.getState().recent).toEqual(["/r/a"]);
    expect(settings.data.lastRepository).toBe("/r/a");
  });

  it("treats stored values with a wrong type as empty", async () => {
    const s = await started({
      settings: memory({ recentRepositories: 42, lastRepository: ["x"] }),
    });
    expect(s.getState().recent).toEqual([]);
    expect(s.getState().repository).toBeNull();
  });

  it("works when settings cannot be read, and shows a notice", async () => {
    const s = await started({ settings: memory({}, { get: true }) });
    expect(s.getState().notice).toMatch(/Could not read/);
    expect(await s.getState().openPath("/r/a")).toBe(true);
  });

  it("opens the repository when saving fails, and shows a notice", async () => {
    const s = await started({ settings: memory({}, { save: true }) });
    expect(await s.getState().openPath("/r/a")).toBe(true);
    expect(s.getState().repository?.root).toBe("/r/a");
    expect(s.getState().notice).toMatch(/Could not save/);
    s.getState().dismissNotice();
    expect(s.getState().notice).toBeNull();
  });

  it("a user open during the startup reopen wins", async () => {
    const lastOpen = deferred<RepositoryInfo>();
    const s = store({
      settings: memory({ recentRepositories: ["/r/last"], lastRepository: "/r/last" }),
      openRepository: (p) => (p === "/r/last" ? lastOpen.promise : Promise.resolve(repo(p))),
    });
    const boot = s.getState().startup();
    await vi.waitFor(() => expect(s.getState().requestId).toBe(1));
    await s.getState().openPath("/r/user");
    lastOpen.resolve(repo("/r/last"));
    await boot;
    expect(s.getState().repository?.root).toBe("/r/user");
  });

  it("a user open before settings load keeps the saved list", async () => {
    const gate = deferred<void>();
    const settings = memory(
      { recentRepositories: ["/r/old1", "/r/old2"], lastRepository: "/r/old1" },
      { getDelay: gate.promise },
    );
    const openRepository = vi.fn(async (p: string) => repo(p));
    const s = store({ settings, openRepository });
    const boot = s.getState().startup();
    await s.getState().openPath("/r/user");
    gate.resolve();
    await boot;
    expect(s.getState().repository?.root).toBe("/r/user");
    expect(openRepository).toHaveBeenCalledTimes(1);
    expect(settings.data).toEqual({
      recentRepositories: ["/r/user", "/r/old1", "/r/old2"],
      lastRepository: "/r/user",
    });
  });

  it("startup runs only once", async () => {
    const openRepository = vi.fn(async (p: string) => repo(p));
    const s = store({
      settings: memory({ lastRepository: "/r/a", recentRepositories: ["/r/a"] }),
      openRepository,
    });
    await Promise.all([s.getState().startup(), s.getState().startup()]);
    expect(openRepository).toHaveBeenCalledTimes(1);
  });

  it("clear keeps the open repository and lastRepository", async () => {
    const settings = memory({ recentRepositories: ["/r/a", "/r/b"], lastRepository: "/r/a" });
    const s = await started({ settings });
    await s.getState().clearRecentRepositories();
    expect(s.getState().recent).toEqual(["/r/a"]);
    expect(settings.data).toEqual({ recentRepositories: ["/r/a"], lastRepository: "/r/a" });
  });
});
