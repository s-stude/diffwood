import { describe, expect, it, vi } from "vitest";
import { LazyStore } from "@tauri-apps/plugin-store";
import { invoke } from "@tauri-apps/api/core";
import {
  loadSettings,
  parseSettings,
  createSettingsWriter,
  parseStatus,
  SAVE_ERROR,
  settingsStatus,
  STATUS_FAILED,
  storeBackend,
  type SettingsBackend,
} from "./settings";

vi.mock("@tauri-apps/plugin-store", () => ({ LazyStore: vi.fn() }));
vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

function backend(data: Record<string, unknown> = {}, fail: { get?: boolean; save?: boolean } = {}) {
  const saved: Record<string, unknown>[] = [];
  const b: SettingsBackend & { data: Record<string, unknown>; saved: typeof saved } = {
    data,
    saved,
    get: async (k) => {
      if (fail.get) throw new Error("read failed");
      return data[k];
    },
    set: async (k, v) => {
      data[k] = v;
    },
    save: async () => {
      if (fail.save) throw new Error("disk full");
      saved.push({ ...data });
    },
  };
  return b;
}

describe("settings", () => {
  it("parses valid values and removes duplicates", () => {
    expect(parseSettings(["/a", "/a", "/b"], "/a")).toEqual({
      settings: { recentRepositories: ["/a", "/b"], lastRepository: "/a" },
      invalid: false,
    });
  });

  it("treats wrong types as empty", () => {
    expect(parseSettings("nope", 5)).toEqual({
      settings: { recentRepositories: [], lastRepository: null },
      invalid: true,
    });
    expect(parseSettings(["/a", 3], null).settings.recentRepositories).toEqual([]);
    expect(parseSettings(undefined, undefined).invalid).toBe(false);
  });

  it("returns empty settings and an error text when reading fails", async () => {
    const r = await loadSettings(backend({}, { get: true }));
    expect(r.settings).toEqual({ recentRepositories: [], lastRepository: null });
    expect(r.error).toMatch(/Could not read/);
  });

  it("returns the raw preferences value", async () => {
    const r = await loadSettings(backend({ preferences: { version: 1 } }));
    expect(r.preferences).toEqual({ version: 1 });
  });
});

describe("settings writer", () => {
  function writerOn(b: ReturnType<typeof backend>, delayMs = 500) {
    const results: (string | null)[] = [];
    const sets: string[] = [];
    const set = b.set;
    b.set = async (k, v) => {
      sets.push(k);
      await set(k, v);
    };
    const w = createSettingsWriter(b, { delayMs, onResult: (e) => results.push(e) });
    return { w, results, sets };
  }

  it("sets at once and saves once after the debounce", async () => {
    vi.useFakeTimers();
    try {
      const b = backend();
      const { w, results } = writerOn(b);
      for (let i = 0; i < 40; i++) {
        void w.write({ preferences: { drawerWidth: 300 + i } });
        await vi.advanceTimersByTimeAsync(50);
        expect(b.data.preferences).toEqual({ drawerWidth: 300 + i });
      }
      expect(b.saved).toHaveLength(0);
      await vi.advanceTimersByTimeAsync(500);
      expect(b.saved).toEqual([{ preferences: { drawerWidth: 339 } }]);
      expect(results).toEqual([null]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("20 toggles in 1 s give at most 2 saves", async () => {
    vi.useFakeTimers();
    try {
      const b = backend();
      const { w } = writerOn(b);
      for (let i = 0; i < 20; i++) {
        void w.write({ preferences: { n: i } });
        await vi.advanceTimersByTimeAsync(50);
      }
      await vi.advanceTimersByTimeAsync(1000);
      expect(b.saved.length).toBeGreaterThan(0);
      expect(b.saved.length).toBeLessThanOrEqual(2);
      expect(b.data.preferences).toEqual({ n: 19 });
    } finally {
      vi.useRealTimers();
    }
  });

  it("a write settles after the save that includes it", async () => {
    const b = backend();
    const { w } = writerOn(b, 0);
    await w.write({ recentRepositories: ["/a"], lastRepository: "/a" });
    expect(b.saved).toEqual([{ recentRepositories: ["/a"], lastRepository: "/a" }]);
  });

  it("keeps the order of mixed writes", async () => {
    const b = backend();
    const { w, sets } = writerOn(b, 0);
    const a = w.write({ recentRepositories: ["/a"], lastRepository: "/a" });
    const p = w.write({ preferences: { diffMode: "inline" } });
    const r = w.write({ recentRepositories: ["/b", "/a"], lastRepository: "/b" });
    await Promise.all([a, p, r]);
    // Writes queued before the chain runs share one set per key (the newest value).
    expect(sets).toEqual(["preferences", "recentRepositories", "lastRepository"]);
    expect(b.data).toEqual({
      recentRepositories: ["/b", "/a"],
      lastRepository: "/b",
      preferences: { diffMode: "inline" },
    });
  });

  it("reports a failed save, and a good save clears it", async () => {
    const b = backend({}, { save: true });
    const { w, results } = writerOn(b, 0);
    await w.write({ lastRepository: "/a" });
    expect(results).toEqual([SAVE_ERROR]);
    b.save = async () => {
      b.saved.push({ ...b.data });
    };
    await w.write({ lastRepository: "/b" });
    expect(results).toEqual([SAVE_ERROR, null]);
  });
});

describe("settings status", () => {
  it("parses the preflight result", () => {
    expect(
      parseStatus({
        storeAllowed: true,
        storePath: "/s/settings.json",
        notice: null,
        damagedCopy: null,
      }),
    ).toEqual({
      storeAllowed: true,
      storePath: "/s/settings.json",
      notice: null,
      damagedCopy: null,
    });
    expect(
      parseStatus({ storeAllowed: false, storePath: "", notice: "N", damagedCopy: null }),
    ).toEqual({
      storeAllowed: false,
      storePath: "",
      notice: "N",
      damagedCopy: null,
    });
    expect(parseStatus({ storeAllowed: false })).toEqual(STATUS_FAILED);
    for (const bad of [null, "x", {}, { storeAllowed: true, storePath: "settings.json" }]) {
      expect(parseStatus(bad)).toEqual(STATUS_FAILED);
    }
  });

  it("never constructs the plugin store before an allowed status", async () => {
    vi.mocked(invoke).mockRejectedValueOnce(new Error("no command"));
    expect(await settingsStatus()).toEqual(STATUS_FAILED);
    await expect(storeBackend.get("recentRepositories")).rejects.toThrow(/not allowed/);
    expect(LazyStore).not.toHaveBeenCalled();

    vi.mocked(invoke).mockResolvedValueOnce({ storeAllowed: false, storePath: "", notice: "N" });
    await settingsStatus();
    await expect(storeBackend.save()).rejects.toThrow(/not allowed/);
    expect(LazyStore).not.toHaveBeenCalled();
  });

  it("opens the plugin store with the absolute path from the preflight", async () => {
    const get = vi.fn(async () => ["/r"]);
    vi.mocked(LazyStore).mockImplementation(function (this: unknown) {
      return { get } as unknown as LazyStore;
    } as unknown as typeof LazyStore);
    vi.mocked(invoke).mockResolvedValueOnce({
      storeAllowed: true,
      storePath: "/s/com.example/settings.json",
      notice: null,
      damagedCopy: null,
    });
    await settingsStatus();
    expect(await storeBackend.get("recentRepositories")).toEqual(["/r"]);
    expect(LazyStore).toHaveBeenCalledWith("/s/com.example/settings.json", {
      autoSave: false,
      defaults: {},
    });
  });
});

describe("settings writer after a failed set", () => {
  it("sets the failed entry again before a later save reports success", async () => {
    const b = backend({ preferences: "old" });
    let failKey: string | null = "preferences";
    const set = b.set;
    b.set = async (k, v) => {
      if (k === failKey) throw new Error("set failed");
      await set(k, v);
    };
    const results: (string | null)[] = [];
    const w = createSettingsWriter(b, { delayMs: 0, onResult: (e) => results.push(e) });
    await w.write({ preferences: "new", lastRepository: "/a" });
    expect(results).toEqual([SAVE_ERROR]);
    expect(b.data.preferences).toBe("old");
    failKey = null;
    await w.write({ recentRepositories: ["/a"] });
    expect(results).toEqual([SAVE_ERROR, null]);
    expect(b.saved.at(-1)).toEqual({
      preferences: "new",
      lastRepository: "/a",
      recentRepositories: ["/a"],
    });
  });

  it("a newer value of an unsent key wins", async () => {
    const b = backend();
    let fail = true;
    const set = b.set;
    b.set = async (k, v) => {
      if (fail) throw new Error("set failed");
      await set(k, v);
    };
    const w = createSettingsWriter(b, { delayMs: 0, onResult: () => undefined });
    await w.write({ preferences: 1 });
    void w.write({ preferences: 2 });
    fail = false;
    await w.write({ lastRepository: "/b" });
    expect(b.data).toEqual({ preferences: 2, lastRepository: "/b" });
  });
});
