import { describe, expect, it, vi } from "vitest";
import { loadSettings, parseSettings, saveSettings, type SettingsBackend } from "./settings";

vi.mock("@tauri-apps/plugin-store", () => ({ LazyStore: vi.fn() }));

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

  it("saves both keys and calls save", async () => {
    const b = backend();
    expect(await saveSettings(b, { recentRepositories: ["/a"], lastRepository: "/a" })).toBeNull();
    expect(b.saved).toEqual([{ recentRepositories: ["/a"], lastRepository: "/a" }]);
  });

  it("returns an error text when saving fails", async () => {
    const b = backend({}, { save: true });
    expect(await saveSettings(b, { recentRepositories: [], lastRepository: null })).toMatch(
      /Could not save/,
    );
  });
});
