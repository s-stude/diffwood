import { afterEach, describe, expect, it, vi } from "vitest";
import { currentHistory, registerHistory } from "./currentHistory";
import { createHistoryStore, type HistoryDeps } from "./history";
import { onAppKey } from "./shortcuts";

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
});
