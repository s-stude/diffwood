import { describe, expect, it, vi } from "vitest";
import type { SettingsBackend } from "../services/settings";
import type { AppError, RepositoryInfo } from "../services/types";
import { createAppStore, type Deps } from "./store";
import { defaultPreferences, withRepo, type Preferences } from "./preferences";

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
    saveDelayMs: 0,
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
    // The startup does not wait for this save (M6 batch 1 review).
    await vi.waitFor(() =>
      expect(settings.data).toEqual({
        recentRepositories: ["/r/user", "/r/old1", "/r/old2"],
        lastRepository: "/r/user",
      }),
    );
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

// A backend whose get/set/save calls wait until the test releases them, one by one.
function gated(data: Record<string, unknown> = {}) {
  const waiting: { op: string; release: () => void }[] = [];
  const gate = (op: string) =>
    new Promise<void>((resolve) => waiting.push({ op, release: resolve }));
  const b: SettingsBackend & { data: Record<string, unknown>; waiting: typeof waiting } = {
    data,
    waiting,
    get: async (k) => {
      await gate("get");
      return data[k];
    },
    set: async (k, v) => {
      await gate("set");
      data[k] = v;
    },
    save: async () => {
      await gate("save");
    },
  };
  return b;
}

async function drain(b: ReturnType<typeof gated>) {
  for (let i = 0; i < 200; i++) {
    await new Promise((r) => setTimeout(r, 0));
    const next = b.waiting.shift();
    if (next) next.release();
    else if (i > 5) {
      await new Promise((r) => setTimeout(r, 0));
      if (b.waiting.length === 0) return;
    }
  }
}

describe("ordering with a slow settings backend", () => {
  async function loadedStore(b: ReturnType<typeof gated>, over: Partial<Deps> = {}) {
    const s = store({ settings: b, ...over });
    const boot = s.getState().startup();
    await drain(b);
    await boot;
    return s;
  }

  it("the last save holds the newest repository when saves overlap", async () => {
    const b = gated();
    const s = await loadedStore(b);
    const first = s.getState().openPath("/a");
    await vi.waitFor(() => expect(b.waiting.length).toBe(1));
    b.waiting.shift()!.release(); // /a: recentRepositories written
    await vi.waitFor(() => expect(b.waiting.length).toBe(1));
    const heldLastOfA = b.waiting.shift()!; // /a: lastRepository write is held
    const second = s.getState().openPath("/b");
    await drain(b); // everything /b may do while /a is held
    heldLastOfA.release();
    await drain(b);
    await Promise.all([first, second]);
    expect(s.getState().repository?.root).toBe("/b");
    expect(b.data).toEqual({ recentRepositories: ["/b", "/a"], lastRepository: "/b" });
  });

  it("keeps every open made while settings load", async () => {
    const b = gated({ recentRepositories: ["/old"], lastRepository: "/old" });
    const openRepository = vi.fn(async (p: string) => repo(p));
    const s = store({ settings: b, openRepository });
    const boot = s.getState().startup();
    await s.getState().openPath("/a");
    await s.getState().openPath("/b");
    await drain(b);
    await boot;
    expect(s.getState().recent).toEqual(["/b", "/a", "/old"]);
    expect(b.data).toEqual({ recentRepositories: ["/b", "/a", "/old"], lastRepository: "/b" });
    expect(openRepository).toHaveBeenCalledTimes(2);
  });

  it("a clear made while settings load is not undone", async () => {
    const b = gated({ recentRepositories: ["/old1", "/old2"], lastRepository: "/old1" });
    const s = store({ settings: b });
    const boot = s.getState().startup();
    await s.getState().openPath("/a");
    await s.getState().clearRecentRepositories();
    await drain(b);
    await boot;
    expect(s.getState().recent).toEqual(["/a"]);
    expect(b.data.recentRepositories).toEqual(["/a"]);
  });

  it("a missing folder removed while settings load stays removed", async () => {
    const b = gated({ recentRepositories: ["/gone", "/old"], lastRepository: "/old" });
    const s = store({
      settings: b,
      openRepository: async (p) =>
        p === "/gone" ? Promise.reject(err("path_not_found")) : repo(p),
    });
    const boot = s.getState().startup();
    await s.getState().openPath("/gone");
    await drain(b);
    await boot;
    expect(s.getState().recent).not.toContain("/gone");
    expect(b.data.recentRepositories).toEqual(["/old"]);
  });

  it("a missing-folder error does not show after a newer open succeeds", async () => {
    const b = gated({ recentRepositories: ["/gone"], lastRepository: null });
    const s = await loadedStore(b, {
      openRepository: async (p) =>
        p === "/gone" ? Promise.reject(err("path_not_found", "Missing /gone")) : repo(p),
    });
    const gone = s.getState().openPath("/gone");
    await new Promise((r) => setTimeout(r, 0));
    const ok = s.getState().openPath("/b");
    await drain(b);
    await Promise.all([gone, ok]);
    expect(s.getState().repository?.root).toBe("/b");
    expect(s.getState().welcomeError).toBeNull();
    expect(s.getState().switchError).toBeNull();
  });

  it("an older failed save does not show a notice after a newer save succeeds", async () => {
    let failNext = true;
    const data: Record<string, unknown> = {};
    const waiting: (() => void)[] = [];
    const settings: SettingsBackend = {
      get: async () => undefined,
      set: async (k, v) => {
        data[k] = v;
      },
      save: async () => {
        const fail = failNext;
        failNext = false;
        await new Promise<void>((r) => waiting.push(r));
        if (fail) throw new Error("disk full");
      },
    };
    const s = await started({ settings });
    const first = s.getState().openPath("/a");
    await vi.waitFor(() => expect(waiting.length).toBe(1));
    const second = s.getState().openPath("/b");
    waiting.shift()!();
    await vi.waitFor(() => expect(waiting.length).toBe(1));
    waiting.shift()!();
    await Promise.all([first, second]);
    expect(s.getState().notice).toBeNull();
    expect(data).toEqual({ recentRepositories: ["/b", "/a"], lastRepository: "/b" });
  });
});

describe("cancel opening", () => {
  it("stops waiting and ignores the late result", async () => {
    const slow = deferred<RepositoryInfo>();
    const s = await started({ openRepository: () => slow.promise });
    const p = s.getState().openPath("/r/slow");
    expect(s.getState().opening).toBe("/r/slow");
    s.getState().cancelOpening();
    expect(s.getState().opening).toBeNull();
    expect(s.getState().busy).toBe(false);
    slow.resolve(repo("/r/slow"));
    expect(await p).toBe(false);
    expect(s.getState().repository).toBeNull();
    expect(s.getState().recent).toEqual([]);
  });

  it("a new open during a slow one wins", async () => {
    const slow = deferred<RepositoryInfo>();
    const s = await started({
      openRepository: (p) => (p === "/r/slow" ? slow.promise : Promise.resolve(repo(p))),
      chooseFolder: async () => "/r/other",
    });
    const p = s.getState().openPath("/r/slow");
    await s.getState().chooseAndOpen();
    slow.reject(err("permission_denied"));
    await p;
    expect(s.getState().repository?.root).toBe("/r/other");
    expect(s.getState().switchError).toBeNull();
    expect(s.getState().welcomeError).toBeNull();
  });

  it("cancel during the startup reopen returns to Welcome", async () => {
    const slow = deferred<RepositoryInfo>();
    const s = store({
      settings: memory({ recentRepositories: ["/slow"], lastRepository: "/slow" }),
      openRepository: () => slow.promise,
    });
    const boot = s.getState().startup();
    await vi.waitFor(() => expect(s.getState().opening).toBe("/slow"));
    s.getState().cancelOpening();
    expect(s.getState().starting).toBe(false);
    expect(s.getState().opening).toBeNull();
    slow.resolve(repo("/slow"));
    await boot;
    expect(s.getState().repository).toBeNull();
    expect(s.getState().welcomeError).toBeNull();
  });

  it("a failed replacement during the startup reopen shows Welcome with its error", async () => {
    const slow = deferred<RepositoryInfo>();
    const s = store({
      settings: memory({ recentRepositories: ["/slow"], lastRepository: "/slow" }),
      openRepository: (p) =>
        p === "/slow" ? slow.promise : Promise.reject(err("not_a_repository")),
      chooseFolder: async () => "/bad",
    });
    const boot = s.getState().startup();
    await vi.waitFor(() => expect(s.getState().opening).toBe("/slow"));
    await s.getState().chooseAndOpen();
    expect(s.getState().starting).toBe(false);
    expect(s.getState().opening).toBeNull();
    expect(s.getState().welcomeError?.code).toBe("not_a_repository");
    slow.reject(err("permission_denied"));
    await boot;
    expect(s.getState().repository).toBeNull();
    expect(s.getState().welcomeError?.code).toBe("not_a_repository");
  });
});

describe("dev open path", () => {
  it("opens the path and never loads or saves settings", async () => {
    const settings = memory({ recentRepositories: ["/r/x"], lastRepository: "/r/x" });
    const s = await started({ settings, devOpenPath: async () => "/r/fixture" });
    expect(s.getState().repository?.root).toBe("/r/fixture");
    expect(s.getState().starting).toBe(false);
    expect(s.getState().recent).toEqual(["/r/fixture"]);
    expect(settings.saves).toBe(0);
    expect(settings.data.lastRepository).toBe("/r/x");
  });

  it("starts normally without a dev path", async () => {
    const settings = memory({ recentRepositories: ["/r/x"], lastRepository: "/r/x" });
    const s = await started({ settings, devOpenPath: async () => null });
    expect(s.getState().repository?.root).toBe("/r/x");
  });
});

describe("settings preflight", () => {
  function counting(data: Record<string, unknown> = {}) {
    const calls = { get: 0, set: 0, save: 0 };
    const b: SettingsBackend = {
      get: async (k) => {
        calls.get++;
        return data[k];
      },
      set: async (k, v) => {
        calls.set++;
        data[k] = v;
      },
      save: async () => {
        calls.save++;
      },
    };
    return { b, calls };
  }

  const NOT_ALLOWED = {
    storeAllowed: false,
    storePath: "",
    notice:
      "Saved settings could not be moved to the new app folder. Changes will not be saved in this session.",
    damagedCopy: null,
  };

  it("a store that is not allowed is never read or written", async () => {
    const { b, calls } = counting({ recentRepositories: ["/r/x"], lastRepository: "/r/x" });
    const openRepository = vi.fn(async (p: string) =>
      p === "/gone" ? Promise.reject(err("path_not_found")) : repo(p),
    );
    const s = store({ settings: b, settingsStatus: async () => NOT_ALLOWED, openRepository });
    const early = s.getState().openPath("/r/early");
    await s.getState().startup();
    await early;
    expect(s.getState().starting).toBe(false);
    expect(s.getState().notice).toBe(NOT_ALLOWED.notice);
    await s.getState().openPath("/r/a");
    await s.getState().openPath("/gone");
    await s.getState().clearRecentRepositories();
    expect(s.getState().recent).toEqual(["/r/a"]);
    expect(calls).toEqual({ get: 0, set: 0, save: 0 });
    expect(openRepository).not.toHaveBeenCalledWith("/r/x");
  });

  it("a damaged file: the notice names the copy, and saves work", async () => {
    const { b, calls } = counting();
    const notice = "Saved settings could not be read. A copy is in /s/settings.damaged-1.json.";
    const s = await started({
      settings: b,
      settingsStatus: async () => ({
        storeAllowed: true,
        storePath: "/s/settings.json",
        notice,
        damagedCopy: "/s/settings.damaged-1.json",
      }),
    });
    expect(s.getState().notice).toBe(notice);
    await s.getState().openPath("/r/a");
    expect(calls.save).toBe(1);
    expect(s.getState().notice).toBe(notice);
  });

  it("GITVIEW_OPEN skips the status and the store", async () => {
    const { b, calls } = counting();
    const settingsStatus = vi.fn(async () => NOT_ALLOWED);
    const s = store({ settings: b, settingsStatus, devOpenPath: async () => "/r/fixture" });
    await s.getState().startup();
    expect(s.getState().repository?.root).toBe("/r/fixture");
    expect(settingsStatus).not.toHaveBeenCalled();
    expect(calls).toEqual({ get: 0, set: 0, save: 0 });
  });
});

describe("preferences", () => {
  const prefsOf = (b: { data: Record<string, unknown> }) => b.data.preferences as Preferences;

  it("loads the saved preferences before the first open", async () => {
    const saved = withRepo({ ...defaultPreferences(), sidebarWidth: 300 }, "/r/a", {
      branchFolders: ["x"],
    });
    const s = await started({
      settings: memory({ recentRepositories: ["/r/a"], lastRepository: null, preferences: saved }),
    });
    expect(s.getState().preferences).toEqual(saved);
  });

  it("a change is set and saved; a recent-list change writes them only when they change", async () => {
    const settings = memory({ recentRepositories: [], lastRepository: null });
    const s = await started({ settings });
    await s.getState().openPath("/r/a");
    expect(settings.data.preferences).toBeUndefined();
    await s.getState().setPreferences((p) => ({ ...p, diffMode: "inline" }));
    expect(prefsOf(settings).diffMode).toBe("inline");
    expect(settings.saves).toBe(2);
  });

  it("per repository entries follow the recent list", async () => {
    const settings = memory();
    const s = await started({ settings });
    await s.getState().openPath("/r/a");
    await s.getState().setPreferences((p) => withRepo(p, "/r/a", { branchFolders: ["a1"] }));
    await s.getState().openPath("/r/b");
    await s.getState().setPreferences((p) => withRepo(p, "/r/b", { branchFolders: ["b1"] }));
    await s.getState().openPath("/r/c");
    await s.getState().setPreferences((p) => withRepo(p, "/r/c", { allLanes: true }));
    expect(Object.keys(prefsOf(settings).repositories).sort()).toEqual(["/r/a", "/r/b", "/r/c"]);
    // a missing folder leaves the list and its entry
    s.setState({ repository: null });
    const gone = await started({
      settings,
      openRepository: async (p) => (p === "/r/a" ? Promise.reject(err("path_not_found")) : repo(p)),
    });
    await gone.getState().openPath("/r/b");
    await gone.getState().openPath("/r/a");
    expect(Object.keys(prefsOf(settings).repositories).sort()).toEqual(["/r/b", "/r/c"]);
    await gone.getState().clearRecentRepositories();
    expect(Object.keys(prefsOf(settings).repositories)).toEqual(["/r/b"]);
    expect(prefsOf(settings).repositories["/r/b"].branchFolders).toEqual(["b1"]);
  });

  it("a newer version is never written while the recent list still saves", async () => {
    const newer = { version: 2, future: true };
    const settings = memory({ recentRepositories: [], lastRepository: null, preferences: newer });
    const sets: string[] = [];
    const set = settings.set;
    settings.set = async (k, v) => {
      sets.push(k);
      await set(k, v);
    };
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const s = await started({ settings });
    expect(s.getState().preferences).toEqual(defaultPreferences());
    await s.getState().openPath("/r/a");
    await s.getState().setPreferences((p) => ({ ...p, diffMode: "inline" }));
    await s.getState().clearRecentRepositories();
    expect(s.getState().preferences.diffMode).toBe("inline");
    expect(sets).not.toContain("preferences");
    expect(settings.data.preferences).toBe(newer);
    expect(settings.data.recentRepositories).toEqual(["/r/a"]);
    vi.restoreAllMocks();
  });

  it("a change made while settings load is kept on the loaded value", async () => {
    let release!: () => void;
    const getDelay = new Promise<void>((r) => (release = r));
    const settings = memory(
      {
        recentRepositories: [],
        lastRepository: null,
        preferences: { version: 1, sidebarWidth: 300 },
      },
      { getDelay },
    );
    const s = store({ settings });
    const boot = s.getState().startup();
    void s.getState().setPreferences((p) => ({ ...p, diffMode: "inline" }));
    release();
    await boot;
    expect(s.getState().preferences).toMatchObject({ sidebarWidth: 300, diffMode: "inline" });
    await vi.waitFor(() => expect(prefsOf(settings).diffMode).toBe("inline"));
  });

  it("GITVIEW_OPEN: preferences are defaults in memory, never read or written", async () => {
    const settings = memory({ preferences: { version: 1, sidebarWidth: 300 } });
    const get = vi.spyOn(settings, "get");
    const s = store({ settings, devOpenPath: async () => "/r/fixture" });
    await s.getState().startup();
    await s.getState().setPreferences((p) => ({ ...p, diffMode: "inline" }));
    expect(s.getState().preferences.sidebarWidth).toBe(240);
    expect(get).not.toHaveBeenCalled();
    expect(settings.saves).toBe(0);
  });

  it("a store that is not allowed keeps preferences in memory only", async () => {
    const settings = memory();
    const s = await started({
      settings,
      settingsStatus: async () => ({
        storeAllowed: false,
        storePath: "",
        notice: "N",
        damagedCopy: null,
      }),
    });
    await s.getState().setPreferences((p) => ({ ...p, sidebarWidth: 333 }));
    expect(s.getState().preferences.sidebarWidth).toBe(333);
    expect(settings.data).toEqual({});
    expect(settings.saves).toBe(0);
  });

  it("previewPreferences changes the memory only", async () => {
    const settings = memory();
    const s = await started({ settings });
    for (let w = 241; w < 281; w++)
      s.getState().previewPreferences((p) => ({ ...p, sidebarWidth: w }));
    expect(settings.saves).toBe(0);
    await s.getState().setPreferences((p) => p);
    expect(prefsOf(settings).sidebarWidth).toBe(280);
    expect(settings.saves).toBe(1);
  });

  it("mixed preference and recent-list writes keep the newest of both", async () => {
    const settings = memory();
    const s = await started({ settings });
    const p1 = s.getState().setPreferences((p) => ({ ...p, diffMode: "inline" }));
    const a = s.getState().openPath("/r/a");
    await a;
    const b = s.getState().openPath("/r/b");
    const p2 = s.getState().setPreferences((p) => ({ ...p, sidebarWidth: 300 }));
    await Promise.all([p1, b, p2]);
    expect(settings.data.recentRepositories).toEqual(["/r/b", "/r/a"]);
    expect(settings.data.lastRepository).toBe("/r/b");
    expect(prefsOf(settings)).toMatchObject({ diffMode: "inline", sidebarWidth: 300 });
  });
});

describe("dialog lock", () => {
  it("a second open while the dialog is up shows no second dialog", async () => {
    const dialog = deferred<string | null>();
    const chooseFolder = vi.fn(() => dialog.promise);
    const s = await started({ chooseFolder });
    const first = s.getState().chooseAndOpen();
    const second = s.getState().chooseAndOpen();
    await second;
    expect(chooseFolder).toHaveBeenCalledTimes(1);
    dialog.resolve("/r/a");
    await first;
    expect(s.getState().repository?.root).toBe("/r/a");
  });

  it("the lock is released when the dialog settles, before the open finishes, also after an error", async () => {
    const slow = deferred<RepositoryInfo>();
    let n = 0;
    const chooseFolder = vi.fn(async () => {
      n++;
      if (n === 1) throw err("git_failed", "dialog failed");
      return n === 2 ? "/r/slow" : "/r/fast";
    });
    const s = await started({
      chooseFolder,
      openRepository: (p) => (p === "/r/slow" ? slow.promise : Promise.resolve(repo(p))),
    });
    await s.getState().chooseAndOpen();
    expect(s.getState().welcomeError?.message).toBe("dialog failed");
    const pending = s.getState().chooseAndOpen();
    await vi.waitFor(() => expect(s.getState().opening).toBe("/r/slow"));
    await s.getState().chooseAndOpen();
    expect(chooseFolder).toHaveBeenCalledTimes(3);
    expect(s.getState().repository?.root).toBe("/r/fast");
    slow.resolve(repo("/r/slow"));
    await pending;
    expect(s.getState().repository?.root).toBe("/r/fast");
  });

  it("an open during the pending startup reopen shows a new dialog; the late reopen is dropped", async () => {
    const slow = deferred<RepositoryInfo>();
    const chooseFolder = vi.fn(async () => "/r/other");
    const s = store({
      settings: memory({ recentRepositories: ["/slow"], lastRepository: "/slow" }),
      openRepository: (p) => (p === "/slow" ? slow.promise : Promise.resolve(repo(p))),
      chooseFolder,
    });
    const boot = s.getState().startup();
    await vi.waitFor(() => expect(s.getState().opening).toBe("/slow"));
    await s.getState().chooseAndOpen();
    expect(chooseFolder).toHaveBeenCalledTimes(1);
    slow.resolve(repo("/slow"));
    await boot;
    expect(s.getState().repository?.root).toBe("/r/other");
  });
});

describe("a failed preference set", () => {
  it("is set again by a later write; the file gets the newest value and the notice goes", async () => {
    const settings = memory({
      recentRepositories: [],
      lastRepository: null,
      preferences: { version: 1, diffMode: "split" },
    });
    const set = settings.set;
    let fail = true;
    settings.set = async (k, v) => {
      if (fail && k === "preferences") throw new Error("set failed");
      await set(k, v);
    };
    const s = await started({ settings });
    await s.getState().setPreferences((p) => ({ ...p, diffMode: "inline" }));
    expect(s.getState().notice).toBe("Could not save settings.");
    fail = false;
    await s.getState().openPath("/r/a");
    expect(s.getState().notice).toBeNull();
    expect((settings.data.preferences as Preferences).diffMode).toBe("inline");
  });
});
