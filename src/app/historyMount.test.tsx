// @vitest-environment happy-dom
import { StrictMode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, renderHook } from "@testing-library/react";
import type { RepositoryInfo, SessionId } from "../services/types";
import { currentHistory } from "./currentHistory";
import type { HistoryDeps } from "./history";
import {
  detailsDeps,
  fileDiffDeps,
  tabDetailsDeps,
  useHistoryStore,
  useTabsStore,
  type PrefsAccess,
} from "./historyMount";
import { defaultPreferences, repoPrefs, type Preferences } from "./preferences";
import type { Commit } from "../services/types";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));
vi.mock("@tauri-apps/plugin-dialog", () => ({ open: vi.fn() }));
vi.mock("@tauri-apps/plugin-store", () => ({ LazyStore: vi.fn() }));

afterEach(cleanup);

const repo: RepositoryInfo = {
  root: "/r/a",
  name: "a",
  head: { kind: "branch", name: "main", unborn: false },
};

function deps() {
  let seq = 0;
  const closes: SessionId[] = [];
  const loads: number[] = [];
  const d: HistoryDeps = {
    getBranches: () => {
      loads.push(loads.length);
      return new Promise(() => undefined);
    },
    getRepositoryInfo: () => new Promise(() => undefined),
    startHistory: () => new Promise(() => undefined),
    getCommits: () => new Promise(() => undefined),
    closeHistory: async (i) => {
      closes.push(i);
    },
    nextIntent: async () => ({ epoch: 1, seq: ++seq }),
    setRepositoryInfo: () => undefined,
  };
  return { d, closes, loads };
}

describe("useHistoryStore", () => {
  it("StrictMode setup → cleanup → setup keeps one live store; the first is disposed", async () => {
    const { d, closes, loads } = deps();
    const { result, unmount } = renderHook(() => useHistoryStore(repo, 1, d), {
      wrapper: StrictMode,
    });
    await Promise.resolve();
    expect(loads).toHaveLength(2);
    expect(closes).toHaveLength(1);
    const live = currentHistory.getState().store;
    expect(live).not.toBeNull();
    expect(result.current).toBe(live);
    unmount();
    await Promise.resolve();
    expect(currentHistory.getState().store).toBeNull();
    expect(closes).toHaveLength(2);
  });

  it("returns no store that belongs to another root#openedId", () => {
    const { d } = deps();
    const first = renderHook(() => useHistoryStore(repo, 1, d));
    const stale = first.result.current;
    expect(stale).not.toBeNull();
    const other = renderHook(() => useHistoryStore(repo, 2, d));
    expect(other.result.current).not.toBe(stale);
    expect(other.result.current?.getState().openedId).toBe(2);
    expect(first.result.current).toBeNull();
  });
});

describe("saved preferences of an open repository", () => {
  function memoryPrefs(start: Preferences = defaultPreferences()) {
    let p = start;
    const access: PrefsAccess = {
      get: () => p,
      set: (update) => {
        p = update(p);
      },
    };
    return { access, now: () => p };
  }

  const repoAt = (root: string): RepositoryInfo => ({ ...repo, root, name: root });
  const commit = (n: number): Commit => ({
    oid: String(n).repeat(40),
    parents: [],
    author: "A",
    time: 0,
    subject: `c${n}`,
  });

  function mount(root: string, opened: number, prefs: PrefsAccess) {
    const { d } = deps();
    return renderHook(() => {
      const store = useHistoryStore(
        repoAt(root),
        opened,
        d,
        detailsDeps,
        tabDetailsDeps,
        fileDiffDeps,
        prefs,
      );
      return { store, tabs: useTabsStore(store) };
    });
  }

  it("open A, collapse a folder, open B, open A: A's folders come back", () => {
    const prefs = memoryPrefs();
    const a = mount("/r/a", 1, prefs.access);
    const sa = a.result.current.store!.getState();
    sa.toggle("heads/feature");
    sa.toggleFileFolder("u:src");
    sa.toggleAllLanes();
    a.unmount();
    const b = mount("/r/b", 2, prefs.access);
    const sb = b.result.current.store!.getState();
    expect([...sb.collapsed]).toEqual(["tags"]);
    expect(sb.allLanes).toBe(false);
    b.unmount();
    const again = mount("/r/a", 3, prefs.access).result.current.store!.getState();
    expect([...again.collapsed]).toEqual(["tags", "heads/feature"]);
    expect([...again.fileFolders]).toEqual(["u:src"]);
    expect(again.allLanes).toBe(true);
  });

  it("the drawer width and the diff mode are app-wide", () => {
    const prefs = memoryPrefs({ ...defaultPreferences(), drawerWidth: 444, diffMode: "inline" });
    const a = mount("/r/a", 1, prefs.access);
    expect(a.result.current.store!.getState().drawerWidth).toBe(444);
    expect(a.result.current.tabs!.getState().diffMode).toBe("inline");
    a.result.current.tabs!.getState().setDiffMode("split");
    a.unmount();
    expect(prefs.now().diffMode).toBe("split");
    expect(mount("/r/b", 2, prefs.access).result.current.tabs!.getState().diffMode).toBe("split");
  });

  it("commit tab folders seed new tabs, also after a restart", () => {
    const prefs = memoryPrefs();
    const a = mount("/r/a", 1, prefs.access);
    const tabs = a.result.current.tabs!.getState;
    tabs().open(commit(1));
    tabs().toggleFolder("u:src");
    tabs().open(commit(2));
    expect(tabs().tabs.get(commit(2).oid)?.collapsed.has("u:src")).toBe(true);
    a.unmount();
    expect(repoPrefs(prefs.now(), "/r/a").commitFolders).toEqual(["u:src"]);
    const restarted = memoryPrefs(JSON.parse(JSON.stringify(prefs.now())) as Preferences);
    const again = mount("/r/a", 2, restarted.access).result.current.tabs!.getState;
    again().open(commit(3));
    expect([...(again().tabs.get(commit(3).oid)?.collapsed ?? [])]).toEqual(["u:src"]);
  });
});
