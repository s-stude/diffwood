// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import { defaultPreferences, withRepo } from "./preferences";

const gate = vi.hoisted(() => {
  let release!: () => void;
  const opened = new Promise<void>((r) => (release = r));
  return { opened, release: () => release() };
});

const saved = vi.hoisted(() => ({ data: {} as Record<string, unknown> }));

vi.mock("@tauri-apps/api/core", () => ({
  invoke: vi.fn(async (cmd: string) => {
    if (cmd === "history_epoch") return 7;
    if (cmd === "settings_status")
      return { storeAllowed: true, storePath: "/s/settings.json", notice: null, damagedCopy: null };
    if (cmd === "open_repository")
      return { root: "/r/a", name: "a", head: { kind: "branch", name: "main", unborn: false } };
    if (cmd === "get_branches" || cmd === "start_history") return new Promise(() => undefined);
    return null;
  }),
}));
vi.mock("@tauri-apps/api/event", () => ({ listen: async () => () => undefined }));
vi.mock("@tauri-apps/api/path", () => ({ homeDir: async () => "/Users/me" }));
vi.mock("@tauri-apps/plugin-dialog", () => ({ open: vi.fn(async () => "/r/a") }));
vi.mock("@tauri-apps/plugin-store", () => ({
  LazyStore: class {
    async get(k: string) {
      await gate.opened;
      return saved.data[k];
    }
    async set(k: string, v: unknown) {
      saved.data[k] = v;
    }
    async save() {}
  },
}));
vi.mock("../diff/monaco", () => ({
  loadMonaco: () => new Promise(() => undefined),
  languageFor: () => "plaintext",
}));

afterEach(cleanup);

describe("an open during the settings load", () => {
  it("the workspace mounts after the load, with the saved preferences", async () => {
    saved.data = {
      recentRepositories: ["/r/a"],
      lastRepository: null,
      preferences: withRepo(
        { ...defaultPreferences(), drawerWidth: 444, diffMode: "inline" },
        "/r/a",
        {
          branchFolders: ["heads/feature"],
          allLanes: true,
        },
      ),
    };
    const { default: App } = await import("./App");
    const { appStore } = await import("./store");
    const { currentHistory } = await import("./currentHistory");
    const { currentTabs } = await import("./historyMount");
    render(<App />);
    await act(async () => {
      await appStore.getState().chooseAndOpen();
    });
    expect(appStore.getState().repository?.root).toBe("/r/a");
    expect(appStore.getState().starting).toBe(true);
    expect(currentHistory.getState().store).toBeNull();
    expect(screen.queryByRole("tab", { name: /History/ })).toBeNull();
    await act(async () => {
      gate.release();
      await new Promise((r) => setTimeout(r, 20));
    });
    const st = appStore.getState();
    const core = await import("@tauri-apps/api/core");
    console.log(
      "DBG",
      JSON.stringify({
        recent: st.recent,
        prefs: st.preferences.drawerWidth,
        calls: vi.mocked(core.invoke).mock.calls.map((c) => c[0]),
      }),
    );
    expect({ starting: st.starting, notice: st.notice, opening: st.opening }).toEqual({
      starting: false,
      notice: null,
      opening: null,
    });
    const history = currentHistory.getState().store!.getState();
    expect(history.drawerWidth).toBe(444);
    expect(history.allLanes).toBe(true);
    expect([...history.collapsed]).toEqual(["heads/feature"]);
    expect(currentTabs()!.getState().diffMode).toBe("inline");
  });
});
