// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { currentHistory, registerHistory } from "./currentHistory";
import { createHistoryStore, type HistoryDeps } from "./history";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { SHORTCUT_GROUPS } from "../components/shortcutList";
import { onHistoryKey } from "../views/history/useHistoryKeys";
import {
  menuHandlers,
  OPEN_REPOSITORY_EVENT,
  REFRESH_EVENT,
  SHOW_SHORTCUTS_EVENT,
} from "./menuActions";
import { modalStore } from "./modal";
import { onAppKey } from "./shortcuts";
import { createTabsStore } from "./tabs";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

afterEach(() => {
  currentHistory.setState({ store: null });
  vi.restoreAllMocks();
});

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
  afterEach(() => modalStore.getState().close());

  it("page ⌘O and ⌘R run no action (the menu owns them); ⌘R and ⇧⌘R are still blocked", () => {
    const { deps } = live();
    for (const k of [key("r"), key("R", { shiftKey: true }), key("r", { repeat: true })]) {
      onAppKey(k.e, {});
      expect(k.preventDefault).toHaveBeenCalled();
    }
    const o = key("o");
    onAppKey(o.e, {});
    expect(o.preventDefault).not.toHaveBeenCalled();
    expect(deps.getRepositoryInfo).not.toHaveBeenCalled();
    const plain = key("r", { metaKey: false });
    onAppKey(plain.e, {});
    expect(plain.preventDefault).not.toHaveBeenCalled();
  });

  it("with a panel open ⌘R and ⇧⌘R are blocked and ⌘1…9 act not", () => {
    const tabs = createTabsStore();
    tabs.getState().open({ oid: "1".repeat(40), parents: [], author: "A", time: 0, subject: "s" });
    modalStore.getState().open("shortcuts");
    for (const k of [key("r"), key("R", { shiftKey: true })]) {
      onAppKey(k.e, { tabs: () => tabs });
      expect(k.preventDefault).toHaveBeenCalled();
    }
    const one = key("1", { code: "Digit1" } as Partial<KeyboardEvent>);
    onAppKey(one.e, { tabs: () => tabs });
    expect(one.preventDefault).not.toHaveBeenCalled();
    expect(tabs.getState().active).toBe("1".repeat(40));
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
    const actions = { tabs: () => tabs };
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
    onAppKey(noStore.e, { tabs: () => null });
    expect(noStore.preventDefault).not.toHaveBeenCalled();
  });
});

describe("menu events", () => {
  afterEach(() => modalStore.getState().close());

  it("refresh refreshes the live history store once; not while refs load, a panel is open, or on welcome", () => {
    const chooseAndOpen = vi.fn(async () => undefined);
    const h = menuHandlers({ chooseAndOpen, history: () => currentHistory.getState().store });
    h[REFRESH_EVENT]();
    const { store, deps } = live();
    store.setState({ loadingRefs: true });
    h[REFRESH_EVENT]();
    store.setState({ loadingRefs: false });
    modalStore.getState().open("shortcuts");
    h[REFRESH_EVENT]();
    expect(deps.getRepositoryInfo).not.toHaveBeenCalled();
    modalStore.getState().close();
    h[REFRESH_EVENT]();
    expect(deps.getRepositoryInfo).toHaveBeenCalledTimes(1);
  });

  it("open-repository closes a panel, then opens the dialog; show-shortcuts toggles the panel", () => {
    const chooseAndOpen = vi.fn(async () => undefined);
    const h = menuHandlers({ chooseAndOpen, history: () => null });
    h[SHOW_SHORTCUTS_EVENT]();
    expect(modalStore.getState().kind).toBe("shortcuts");
    h[SHOW_SHORTCUTS_EVENT]();
    expect(modalStore.getState().kind).toBeNull();
    modalStore.getState().open("notices");
    h[SHOW_SHORTCUTS_EVENT]();
    expect(modalStore.getState().kind).toBe("shortcuts");
    h[OPEN_REPOSITORY_EVENT]();
    expect(modalStore.getState().kind).toBeNull();
    expect(chooseAndOpen).toHaveBeenCalledTimes(1);
  });
});

// The panel lists every menu accelerator and every key the page handlers act on.
describe("the shortcuts panel list", () => {
  const rows = (title: string) =>
    SHORTCUT_GROUPS.find((g) => g.title === title)!.rows.map((r) => r.keys);

  const menuKeys = () => {
    const src = readFileSync(resolve(__dirname, "../../src-tauri/src/menu.rs"), "utf8");
    const spec = src.slice(src.indexOf("pub fn spec("), src.indexOf("fn build_item"));
    return [...spec.matchAll(/accelerator: "(CmdOrCtrl\+[^"]+)"/g)].map((m) =>
      m[1].replace("CmdOrCtrl+Shift+", "⇧⌘").replace("CmdOrCtrl+", "⌘"),
    );
  };

  it("has every custom menu accelerator", () => {
    const keys = menuKeys();
    expect(keys.sort()).toEqual(["⇧⌘W", "⌘/", "⌘O", "⌘R", "⌘W"].sort());
    for (const k of keys) expect(rows("App")).toContain(k);
  });

  it("has ⌘1…9, the keys of onAppKey", () => {
    const tabs = createTabsStore();
    const acted = [];
    for (let n = 1; n <= 9; n++) {
      const k = key(String(n), { code: `Digit${n}` } as Partial<KeyboardEvent>);
      onAppKey(k.e, { tabs: () => tabs });
      if (k.preventDefault.mock.calls.length > 0) acted.push(n);
    }
    expect(acted).toEqual([1]);
    expect(rows("App")).toContain("⌘1…9");
  });

  it("has every key onHistoryKey acts on", () => {
    const { store } = live();
    const tabs = createTabsStore();
    store.setState({ drawer: true });
    const candidates = [
      "ArrowUp",
      "ArrowDown",
      "ArrowLeft",
      "ArrowRight",
      "PageUp",
      "PageDown",
      "Home",
      "End",
      "Enter",
      "Escape",
      "Tab",
      "Backspace",
      "Delete",
      " ",
      "a",
      "j",
      "k",
    ];
    const names: Record<string, string> = {
      ArrowUp: "↑ ↓",
      ArrowDown: "↑ ↓",
      PageUp: "Page Up / Page Down",
      PageDown: "Page Up / Page Down",
      Home: "Home / End",
      End: "Home / End",
      Enter: "Enter",
      Escape: "Esc",
    };
    const handled = new Set<string>();
    for (const k of candidates) {
      if (k === "Enter")
        store.setState({
          selection: {
            commit: { oid: "1".repeat(40), parents: [], author: "", time: 0, subject: "" },
            index: 0,
          },
        });
      const { e, preventDefault } = key(k, {
        metaKey: false,
        target: null,
      } as Partial<KeyboardEvent>);
      if (k === "Escape") store.setState({ drawer: true });
      onHistoryKey(e, store, tabs);
      tabs.getState().activate("history");
      if (preventDefault.mock.calls.length > 0) handled.add(names[k] ?? k);
    }
    for (const k of ["ArrowUp", "ArrowDown"]) {
      const { e, preventDefault } = key(k, {
        metaKey: false,
        shiftKey: true,
        target: null,
      } as Partial<KeyboardEvent>);
      onHistoryKey(e, store, tabs);
      if (preventDefault.mock.calls.length > 0) handled.add("⇧↑ ⇧↓");
    }
    expect([...handled].sort()).toEqual([...new Set(rows("History"))].sort());
  });

  it("History keys act not while a panel is open", () => {
    const { store } = live();
    store.setState({ drawer: true });
    modalStore.getState().open("shortcuts");
    const { e, preventDefault } = key("Escape", {
      metaKey: false,
      target: null,
    } as Partial<KeyboardEvent>);
    onHistoryKey(e, store, createTabsStore());
    expect(preventDefault).not.toHaveBeenCalled();
    expect(store.getState().drawer).toBe(true);
  });
});
