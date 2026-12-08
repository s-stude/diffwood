import { afterEach, describe, expect, it, vi } from "vitest";
import { currentHistory, registerHistory } from "./currentHistory";
import { createHistoryStore, type HistoryDeps } from "./history";
import { onAppKey } from "./shortcuts";
import { createTabsStore } from "./tabs";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

afterEach(() => currentHistory.setState({ store: null }));

const never = () => new Promise<never>(() => undefined);

function key(k: string, mods: Partial<KeyboardEvent> = {}) {
  const e = {
    key: k,
    metaKey: true,
    shiftKey: false,
    altKey: false,
    ctrlKey: false,
    repeat: false,
    ...mods,
  };
  const preventDefault = vi.fn();
  return { e: { ...e, preventDefault } as unknown as KeyboardEvent, preventDefault };
}

function live() {
  const deps: HistoryDeps = {
    getBranches: never,
    getRepositoryInfo: vi.fn(never),
    startHistory: never,
    getCommits: never,
    closeHistory: async () => undefined,
    nextIntent: async () => ({ epoch: 1, seq: 1 }),
    setRepositoryInfo: () => undefined,
  };
  const store = createHistoryStore(
    "/r/a",
    1,
    { kind: "branch", name: "main", unborn: false },
    deps,
  );
  registerHistory(store);
  return { store, deps };
}

describe("onAppKey", () => {
  it("⌘R refreshes the live history store and never reaches the WebView", () => {
    const { deps } = live();
    const { e, preventDefault } = key("r");
    onAppKey(e, { chooseAndOpen: vi.fn() });
    expect(preventDefault).toHaveBeenCalled();
    expect(deps.getRepositoryInfo).toHaveBeenCalledWith("/r/a");
  });

  it("⌘R while refs load, ⇧⌘R and a repeated key do not refresh but are blocked", () => {
    const { store, deps } = live();
    store.setState({ loadingRefs: true });
    for (const k of [key("r"), key("R", { shiftKey: true }), key("r", { repeat: true })]) {
      if (k.e.repeat || k.e.shiftKey) store.setState({ loadingRefs: false });
      onAppKey(k.e, { chooseAndOpen: vi.fn() });
      expect(k.preventDefault).toHaveBeenCalled();
    }
    expect(deps.getRepositoryInfo).not.toHaveBeenCalled();
  });

  it("⌘R with no repository open is blocked and does nothing", () => {
    const { e, preventDefault } = key("r");
    onAppKey(e, { chooseAndOpen: vi.fn() });
    expect(preventDefault).toHaveBeenCalled();
  });

  it("⌘O opens; other keys pass", () => {
    const open = vi.fn();
    onAppKey(key("o").e, { chooseAndOpen: open });
    expect(open).toHaveBeenCalledTimes(1);
    const plain = key("r", { metaKey: false });
    onAppKey(plain.e, { chooseAndOpen: open });
    expect(plain.preventDefault).not.toHaveBeenCalled();
  });

  it("⌘1 activates History, ⌘2 the first commit tab; ⌘ with no tab, Shift or ⌥ does nothing", () => {
    const tabs = createTabsStore();
    const c = (n: number) => ({
      oid: String(n).repeat(40),
      parents: [],
      author: "Ann",
      time: 0,
      subject: `s${n}`,
    });
    for (const n of [1, 2, 3]) tabs.getState().open(c(n));
    const actions = { chooseAndOpen: vi.fn(), tabs: () => tabs };
    const one = key("1", { code: "Digit1" } as Partial<KeyboardEvent>);
    onAppKey(one.e, actions);
    expect(one.preventDefault).toHaveBeenCalled();
    expect(tabs.getState().active).toBe("history");
    const two = key("2", { code: "Digit2" } as Partial<KeyboardEvent>);
    onAppKey(two.e, actions);
    expect(tabs.getState().active).toBe(c(1).oid);
    const nine = key("9", { code: "Digit9" } as Partial<KeyboardEvent>);
    onAppKey(nine.e, actions);
    expect(nine.preventDefault).not.toHaveBeenCalled();
    expect(tabs.getState().active).toBe(c(1).oid);
    for (const mods of [{ shiftKey: true }, { altKey: true }, { ctrlKey: true }]) {
      const k = key("3", { code: "Digit3", ...mods } as Partial<KeyboardEvent>);
      onAppKey(k.e, actions);
      expect(k.preventDefault).not.toHaveBeenCalled();
    }
    expect(tabs.getState().active).toBe(c(1).oid);
    const noStore = key("1", { code: "Digit1" } as Partial<KeyboardEvent>);
    onAppKey(noStore.e, { chooseAndOpen: vi.fn(), tabs: () => null });
    expect(noStore.preventDefault).not.toHaveBeenCalled();
  });
});
