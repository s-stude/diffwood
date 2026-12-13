import { describe, expect, it, vi } from "vitest";
import type {
  AppError,
  Commit,
  CommitPage,
  Head,
  HistorySession,
  Ref,
  RepositoryInfo,
  SessionId,
} from "../services/types";
import {
  createHistoryStore,
  NOT_LOADED,
  selectedRange,
  type HistoryDeps,
  type HistoryStore,
} from "./history";
import { createAppStore } from "./store";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));
vi.mock("@tauri-apps/plugin-dialog", () => ({ open: vi.fn() }));
vi.mock("@tauri-apps/plugin-store", () => ({ LazyStore: vi.fn() }));

type Deferred<T> = { promise: Promise<T>; resolve: (v: T) => void; reject: (e: unknown) => void };

function deferred<T>(): Deferred<T> {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const tick = () => new Promise((r) => setTimeout(r, 0));

const branch = (name: string, unborn = false): Head => ({ kind: "branch", name, unborn });
const ref = (name: string, kind: Ref["kind"] = "local"): Ref => {
  const prefix = { local: "refs/heads/", remote: "refs/remotes/", tag: "refs/tags/" }[kind];
  return { full: prefix + name, name, kind, target: "f".repeat(40) };
};
const commit = (i: number): Commit => ({
  oid: i.toString(16).padStart(40, "0"),
  parents: [],
  author: "Ann",
  time: 1_700_000_000 + i,
  subject: `c${i}`,
});
const err = (code: AppError["code"]): AppError => ({ code, message: code });
const info = (root: string, head: Head): RepositoryInfo => ({ root, name: root, head });

type Call<A extends unknown[], R> = { args: A; d: Deferred<R> };

// Every backend call waits until the test resolves it (gated fake).
function backend() {
  const calls = {
    branches: [] as Call<[string], Ref[]>[],
    info: [] as Call<[string], RepositoryInfo>[],
    start: [] as Call<[SessionId, string, string], HistorySession>[],
    commits: [] as Call<[SessionId, number, number], CommitPage>[],
    close: [] as SessionId[],
    infoWrites: [] as [RepositoryInfo, number][],
  };
  let seq = 0;
  const gate = <A extends unknown[], R>(list: Call<A, R>[], args: A) => {
    const d = deferred<R>();
    list.push({ args, d });
    return d.promise;
  };
  const deps: HistoryDeps = {
    getBranches: (root) => gate(calls.branches, [root]),
    getRepositoryInfo: (root) => gate(calls.info, [root]),
    startHistory: (intent, root, rev) => gate(calls.start, [intent, root, rev]),
    getCommits: (s, cursor, limit) => gate(calls.commits, [s, cursor, limit]),
    closeHistory: async (intent) => {
      calls.close.push(intent);
    },
    nextIntent: async () => ({ epoch: 1, seq: ++seq }),
    setRepositoryInfo: (i, o) => {
      calls.infoWrites.push([i, o]);
    },
    pageSize: 2,
  };
  const session = (call: Call<[SessionId, string, string], HistorySession>): HistorySession => ({
    session: call.args[0],
    oid: "e".repeat(40),
  });
  // Resolves the n-th start with its own intent as the session id.
  const started = async (n: number) => {
    const c = calls.start[n];
    c.d.resolve(session(c));
    await tick();
    return c.args[0];
  };
  const page = async (n: number, commits: Commit[], done: boolean) => {
    calls.commits[n].d.resolve({ commits, done });
    await tick();
  };
  return { calls, deps, started, page };
}

async function loaded(head: Head = branch("main"), refs: Ref[] = [ref("main"), ref("dev")]) {
  const b = backend();
  const s = createHistoryStore("/r/a", 1, head, b.deps);
  const done = s.getState().load();
  await tick();
  b.calls.branches[0].d.resolve(refs);
  await tick();
  return { ...b, s, done };
}

describe("default selection", () => {
  it("selects the HEAD branch and loads the first page", async () => {
    const { s, calls, started, page } = await loaded();
    expect(calls.start[0].args[2]).toBe("refs/heads/main");
    expect(s.getState().selected).toBe("refs/heads/main");
    const id = await started(0);
    expect(calls.commits[0].args).toEqual([id, 0, 2]);
    await page(0, [commit(1), commit(2)], false);
    expect(
      s
        .getState()
        .list.toArray()
        .map((c) => c.subject),
    ).toEqual(["c1", "c2"]);
    expect(s.getState().loadingCommits).toBe(false);
  });

  it("selects HEAD when detached", async () => {
    const { s, calls } = await loaded({ kind: "detached", oid: "a".repeat(40) });
    expect(calls.start[0].args[2]).toBe("HEAD");
    expect(s.getState().selected).toBe("HEAD");
  });

  it("starts no session for an unborn branch and closes older work", async () => {
    const { s, calls } = await loaded(branch("main", true), []);
    await tick();
    expect(calls.start).toHaveLength(0);
    expect(calls.close).toHaveLength(1);
    expect(s.getState().emptyText).toBe("No commits yet on main");
    expect(s.getState().done).toBe(true);
  });
});

describe("select and pages", () => {
  it("two selects that finish in reverse order: only the newer writes", async () => {
    const { s, calls, started, page } = await loaded();
    await started(0);
    void s.getState().select("refs/heads/dev");
    await tick();
    void s.getState().select("refs/tags/v1");
    await tick();
    expect(calls.start).toHaveLength(3);
    await started(2);
    await page(1, [commit(9)], true);
    await started(1);
    expect(calls.commits).toHaveLength(2);
    expect(s.getState().selected).toBe("refs/tags/v1");
    expect(
      s
        .getState()
        .list.toArray()
        .map((c) => c.subject),
    ).toEqual(["c9"]);
    expect(s.getState().session?.session).toEqual(calls.start[2].args[0]);
  });

  it("loadMore called twice sends one request", async () => {
    const { s, calls, started, page } = await loaded();
    await started(0);
    await page(0, [commit(1), commit(2)], false);
    void s.getState().loadMore();
    void s.getState().loadMore();
    await tick();
    expect(calls.commits).toHaveLength(2);
    expect(calls.commits[1].args[1]).toBe(2);
    await page(1, [commit(3)], true);
    expect(s.getState().list.toArray()).toHaveLength(3);
    expect(s.getState().done).toBe(true);
    void s.getState().loadMore();
    await tick();
    expect(calls.commits).toHaveLength(2);
  });

  it("drops a page of an old session after a select", async () => {
    const { s, started, page } = await loaded();
    await started(0);
    await page(0, [commit(1), commit(2)], false);
    void s.getState().loadMore();
    await tick();
    void s.getState().select("refs/heads/dev");
    await tick();
    await page(1, [commit(3)], false);
    expect(s.getState().list.toArray()).toEqual([]);
    await started(1);
    await page(2, [commit(7)], true);
    expect(
      s
        .getState()
        .list.toArray()
        .map((c) => c.subject),
    ).toEqual(["c7"]);
  });

  it("history_session_expired is silent for a stale request, an error for the current one", async () => {
    const { s, calls, started } = await loaded();
    await started(0);
    void s.getState().select("refs/heads/dev");
    await tick();
    calls.commits[0].d.reject(err("history_session_expired"));
    await tick();
    expect(s.getState().error).toBeNull();
    await started(1);
    calls.commits[1].d.reject(err("history_session_expired"));
    await tick();
    expect(s.getState().error?.code).toBe("history_session_expired");
  });

  it("history_busy is an error", async () => {
    const { s, calls, started } = await loaded();
    await started(0);
    calls.commits[0].d.reject(err("history_busy"));
    await tick();
    expect(s.getState().error?.code).toBe("history_busy");
  });

  it("retry starts a new session from the top", async () => {
    const { s, calls, started, page } = await loaded();
    await started(0);
    await page(0, [commit(1), commit(2)], false);
    void s.getState().loadMore();
    await tick();
    calls.commits[1].d.reject(err("git_timeout"));
    await tick();
    expect(s.getState().error?.code).toBe("git_timeout");
    void s.getState().loadMore();
    await tick();
    expect(calls.commits).toHaveLength(2);
    void s.getState().retry();
    await tick();
    expect(calls.start).toHaveLength(2);
    expect(calls.start[1].args[2]).toBe("refs/heads/main");
    const id = await started(1);
    expect(calls.commits[2].args).toEqual([id, 0, 2]);
    expect(s.getState().error).toBeNull();
  });

  it("a start error shows; ref_not_found keeps the message", async () => {
    const { s, calls } = await loaded();
    calls.start[0].d.reject({
      code: "ref_not_found",
      message: "The branch main no longer exists. Refresh.",
    });
    await tick();
    expect(s.getState().error?.message).toContain("no longer exists");
    expect(s.getState().loadingCommits).toBe(false);
  });
});

describe("refresh", () => {
  async function refreshed(b: Awaited<ReturnType<typeof loaded>>, head: Head, refs: Ref[], n = 0) {
    void b.s.getState().refresh();
    await tick();
    b.calls.info[n].d.resolve(info("/r/a", head));
    await tick();
    b.calls.branches[n + 1].d.resolve(refs);
    await tick();
  }

  it("keeps the selection, keeps the old list until the new first page, updates HEAD", async () => {
    const b = await loaded();
    await b.started(0);
    await b.page(0, [commit(1), commit(2)], false);
    void b.s.getState().select("refs/heads/dev");
    await tick();
    await b.started(1);
    await b.page(1, [commit(5)], true);
    await refreshed(b, branch("dev"), [ref("main"), ref("dev")]);
    expect(b.s.getState().head).toEqual(branch("dev"));
    expect(b.calls.infoWrites).toEqual([[info("/r/a", branch("dev")), 1]]);
    expect(b.calls.start[2].args[2]).toBe("refs/heads/dev");
    expect(
      b.s
        .getState()
        .list.toArray()
        .map((c) => c.subject),
    ).toEqual(["c5"]);
    await b.started(2);
    await b.page(2, [commit(6), commit(5)], false);
    expect(
      b.s
        .getState()
        .list.toArray()
        .map((c) => c.subject),
    ).toEqual(["c6", "c5"]);
  });

  it("the old list keeps its done state until the new first page (no N+ flicker)", async () => {
    const b = await loaded();
    await b.started(0);
    await b.page(0, [commit(1)], true);
    await refreshed(b, branch("main"), [ref("main"), ref("dev")]);
    await b.started(1);
    expect(b.s.getState().done).toBe(true);
    expect(b.s.getState().list.toArray()).toHaveLength(1);
    await b.page(1, [commit(2), commit(1)], false);
    expect(b.s.getState().done).toBe(false);
    expect(b.s.getState().list.toArray()).toHaveLength(2);
  });

  it("a refresh clears an old notice", async () => {
    const b = await loaded();
    b.s.setState({ notice: "The branch x no longer exists." });
    void b.s.getState().refresh();
    expect(b.s.getState().notice).toBeNull();
  });

  it("falls back to the HEAD branch with a notice when the selected ref is gone", async () => {
    const b = await loaded();
    await b.started(0);
    void b.s.getState().select("refs/heads/dev");
    await tick();
    await b.started(1);
    await refreshed(b, branch("main"), [ref("main")]);
    expect(b.s.getState().notice).toBe("The branch dev no longer exists.");
    expect(b.calls.start[2].args[2]).toBe("refs/heads/main");
    expect(b.s.getState().selected).toBe("refs/heads/main");
  });

  it("an unborn branch that got a commit is opened, without a notice", async () => {
    const b = await loaded(branch("main", true), []);
    await refreshed(b, branch("main"), [ref("main")]);
    expect(b.s.getState().notice).toBeNull();
    expect(b.calls.start[0].args[2]).toBe("refs/heads/main");
  });

  it("two refreshes: only the second writes", async () => {
    const b = await loaded();
    await b.started(0);
    void b.s.getState().refresh();
    await tick();
    void b.s.getState().refresh();
    await tick();
    b.calls.info[1].d.resolve(info("/r/a", branch("main")));
    await tick();
    b.calls.info[0].d.resolve(info("/r/a", branch("old")));
    await tick();
    expect(b.calls.infoWrites).toHaveLength(1);
    expect(b.s.getState().head).toEqual(branch("main"));
    b.calls.branches[1].d.resolve([ref("main")]);
    await tick();
    expect(b.calls.start).toHaveLength(2);
  });

  it("a select during a refresh wins; the refresh starts no session", async () => {
    const b = await loaded();
    await b.started(0);
    void b.s.getState().refresh();
    await tick();
    b.calls.info[0].d.resolve(info("/r/a", branch("main")));
    await tick();
    void b.s.getState().select("refs/heads/dev");
    await tick();
    b.calls.branches[1].d.resolve([ref("main"), ref("dev")]);
    await tick();
    expect(b.calls.start.map((c) => c.args[2])).toEqual(["refs/heads/main", "refs/heads/dev"]);
    expect(b.s.getState().selected).toBe("refs/heads/dev");
  });

  it("a slow load that finishes after a refresh does not write", async () => {
    const b = backend();
    const s = createHistoryStore("/r/a", 1, branch("main"), b.deps);
    void s.getState().load();
    await tick();
    void s.getState().refresh();
    await tick();
    b.calls.info[0].d.resolve(info("/r/a", branch("main")));
    await tick();
    b.calls.branches[1].d.resolve([ref("main"), ref("new")]);
    await tick();
    b.calls.branches[0].d.resolve([ref("main")]);
    await tick();
    expect(s.getState().refs.map((r) => r.name)).toEqual(["main", "new"]);
    expect(b.calls.start).toHaveLength(1);
  });
});

describe("refresh and the app store", () => {
  function app() {
    const opens: Record<string, Deferred<RepositoryInfo>[]> = {};
    const store = createAppStore({
      openRepository: (p) => {
        const d = deferred<RepositoryInfo>();
        (opens[p] ??= []).push(d);
        return d.promise;
      },
      chooseFolder: async () => null,
      settings: {
        get: async () => undefined,
        set: async () => undefined,
        save: async () => undefined,
      },
    });
    const open = async (path: string, result: RepositoryInfo | AppError) => {
      const p = store.getState().openPath(path);
      await tick();
      const d = opens[path].at(-1)!;
      if ("root" in result) d.resolve(result);
      else d.reject(result);
      await p;
    };
    return { store, opens, open };
  }

  function historyFor(a: ReturnType<typeof app>) {
    const b = backend();
    const repo = a.store.getState().repository!;
    const s = createHistoryStore(repo.root, a.store.getState().openedId, repo.head, {
      ...b.deps,
      setRepositoryInfo: (i, o) => a.store.getState().setRepositoryInfo(i, o),
    });
    return { b, s };
  }

  const refreshTo = async (h: ReturnType<typeof historyFor>, head: Head) => {
    void h.s.getState().refresh();
    await tick();
    h.b.calls.info[0].d.resolve(info("/r/a", head));
    await tick();
  };

  it("a late refresh of A after the user opened B writes nothing", async () => {
    const a = app();
    await a.open("/r/a", info("/r/a", branch("main")));
    const h = historyFor(a);
    void h.s.getState().refresh();
    await tick();
    await a.open("/r/b", info("/r/b", branch("main")));
    h.b.calls.info[0].d.resolve(info("/r/a", branch("late")));
    await tick();
    expect(a.store.getState().repository?.root).toBe("/r/b");
    expect(a.store.getState().repository?.head).toEqual(branch("main"));
  });

  it("a late refresh of A after A → B → A writes nothing", async () => {
    const a = app();
    await a.open("/r/a", info("/r/a", branch("main")));
    const h = historyFor(a);
    void h.s.getState().refresh();
    await tick();
    await a.open("/r/b", info("/r/b", branch("main")));
    await a.open("/r/a", info("/r/a", branch("main")));
    h.b.calls.info[0].d.resolve(info("/r/a", branch("late")));
    await tick();
    expect(a.store.getState().repository?.head).toEqual(branch("main"));
  });

  it("a successful reopen of A gets a new openedId; the old store's refresh writes nothing", async () => {
    const a = app();
    await a.open("/r/a", info("/r/a", branch("main")));
    const first = a.store.getState().openedId;
    const h = historyFor(a);
    await a.open("/r/a", info("/r/a", branch("main")));
    expect(a.store.getState().openedId).toBe(first + 1);
    await refreshTo(h, branch("late"));
    expect(a.store.getState().repository?.head).toEqual(branch("main"));
  });

  it("refresh of A still works after a failed or a cancelled switch", async () => {
    const a = app();
    await a.open("/r/a", info("/r/a", branch("main")));
    const h = historyFor(a);
    await a.open("/r/x", err("not_a_repository"));
    const p = a.store.getState().openPath("/r/y");
    await tick();
    a.store.getState().cancelOpening();
    void p;
    expect(a.store.getState().repository?.root).toBe("/r/a");
    await refreshTo(h, branch("dev"));
    expect(a.store.getState().repository?.head).toEqual(branch("dev"));
  });
});

describe("dispose", () => {
  it("a disposed store writes nothing and closes with a newer intent", async () => {
    const b = await loaded();
    const before = { ...b.s.getState() };
    b.s.getState().dispose();
    await tick();
    expect(b.calls.close).toHaveLength(1);
    expect(b.calls.close[0].seq).toBeGreaterThan(b.calls.start[0].args[0].seq);
    await b.started(0);
    expect(b.calls.commits).toHaveLength(0);
    expect(b.s.getState().session).toBe(before.session);
  });
});

describe("batch 2 review (Codex chat-002 msg-007)", () => {
  it("drops an old page error while refresh waits for its new start", async () => {
    const b = await loaded();
    await b.started(0);
    await b.page(0, [commit(1), commit(2)], false);
    const oldPage = b.s.getState().loadMore();
    const fresh = b.s.getState().refresh();
    await tick();
    b.calls.info[0].d.resolve(info("/r/a", branch("main")));
    await tick();
    b.calls.branches[1].d.resolve([ref("main"), ref("dev")]);
    await tick();
    b.calls.commits[1].d.reject(err("history_session_expired"));
    await oldPage;
    await b.started(1);
    await b.page(2, [commit(9), commit(8)], false);
    await fresh;
    expect(b.s.getState().error).toBeNull();
    const before = b.calls.commits.length;
    void b.s.getState().loadMore();
    await tick();
    expect(b.calls.commits).toHaveLength(before + 1);
  });

  it("sends no page for a session that a newer intent replaces", async () => {
    const b = await loaded();
    await b.started(0);
    await b.page(0, [commit(1), commit(2)], false);
    void b.s.getState().refresh();
    await tick();
    b.calls.info[0].d.resolve(info("/r/a", branch("main")));
    await tick();
    b.calls.branches[1].d.resolve([ref("main")]);
    await tick();
    void b.s.getState().loadMore();
    await tick();
    expect(b.calls.commits).toHaveLength(1);
  });

  it("clears the cancelled refresh loading flag after selection (held info)", async () => {
    const b = await loaded();
    await b.started(0);
    await b.page(0, [commit(1)], true);
    const fresh = b.s.getState().refresh();
    await tick();
    const selected = b.s.getState().select("refs/heads/dev");
    await tick();
    await b.started(1);
    await b.page(1, [commit(9)], true);
    await selected;
    b.calls.info[0].d.resolve(info("/r/a", branch("main")));
    await fresh;
    expect(b.s.getState().selected).toBe("refs/heads/dev");
    expect(b.s.getState().loadingRefs).toBe(false);
    expect(b.s.getState().loadingCommits).toBe(false);
  });

  it("clears the cancelled refresh loading flag after selection (held refs)", async () => {
    const b = await loaded();
    await b.started(0);
    await b.page(0, [commit(1)], true);
    const fresh = b.s.getState().refresh();
    await tick();
    b.calls.info[0].d.resolve(info("/r/a", branch("main")));
    await tick();
    const selected = b.s.getState().select("refs/heads/dev");
    await tick();
    await b.started(1);
    await b.page(1, [commit(9)], true);
    await selected;
    b.calls.branches[1].d.resolve([ref("main"), ref("dev")]);
    await fresh;
    expect(b.s.getState().selected).toBe("refs/heads/dev");
    expect(b.s.getState().loadingRefs).toBe(false);
    expect(b.s.getState().loadingCommits).toBe(false);
  });

  it("an epoch failure shows an error and Retry recovers", async () => {
    const b = backend();
    let fail = true;
    const s = createHistoryStore("/r/a", 1, branch("main"), {
      ...b.deps,
      nextIntent: async () => {
        if (fail) throw err("git_failed");
        return { epoch: 1, seq: 5 };
      },
    });
    const done = s.getState().load();
    await tick();
    b.calls.branches[0].d.resolve([ref("main")]);
    await done;
    expect(s.getState().error?.code).toBe("git_failed");
    expect(s.getState().loadingCommits).toBe(false);
    fail = false;
    void s.getState().retry();
    await tick();
    expect(b.calls.start).toHaveLength(1);
  });
});

describe("graph per session (M3)", () => {
  const linked = (i: number, ...parents: number[]): Commit => ({
    ...commit(i),
    parents: parents.map((p) => commit(p).oid),
  });

  it("pages append and the graph grows in the same update; a lane stays open across pages", async () => {
    const { s, started, page } = await loaded();
    const seen: [number, number, number][] = [];
    s.subscribe((st) => seen.push([st.count, st.list.count, st.list.rows.length]));
    await started(0);
    await page(0, [linked(1, 2, 3), linked(2, 3)], false);
    expect(s.getState().list.state.lanes).toEqual([null, commit(3).oid]);
    void s.getState().loadMore();
    await tick();
    await page(1, [linked(3)], true);
    for (const [count, listCount, rows] of seen) {
      expect(listCount).toBe(count);
      expect(rows).toBe(count);
    }
    const { list } = s.getState();
    expect(list.count).toBe(3);
    expect(list.commitAt(2)?.subject).toBe("c3");
    expect(list.rows.rowAt(0).outs).toEqual([0, 1]);
    expect(list.rows.rowAt(1).outs).toEqual([1]);
    expect(list.rows.rowAt(2)).toEqual({ col: 1, flags: 0, through: [1], ins: [], outs: [] });
    expect(list.state).toEqual({ lanes: [], width: 2, rows: 3 });
  });

  it("a page of a retired session changes neither list nor graph", async () => {
    const { s, calls, started, page } = await loaded();
    await started(0);
    await page(0, [linked(1, 2), linked(2, 3)], false);
    void s.getState().loadMore();
    await tick();
    const before = s.getState().list;
    void s.getState().refresh();
    await tick();
    calls.info[0].d.resolve(info("/r/a", branch("main")));
    await tick();
    calls.branches[1].d.resolve([ref("main"), ref("dev")]);
    await tick();
    expect(calls.start).toHaveLength(2);
    await page(1, [linked(3)], true);
    expect(s.getState().list).toBe(before);
    expect(before.count).toBe(2);
    expect(before.rows.length).toBe(2);
    expect(before.state.lanes).toEqual([commit(3).oid]);
  });

  it("refresh keeps the old list and graph until the new first page, then restarts the layout", async () => {
    const b = await loaded();
    await b.started(0);
    await b.page(0, [linked(1, 2), linked(2, 3)], false);
    const old = b.s.getState().list;
    void b.s.getState().refresh();
    await tick();
    b.calls.info[0].d.resolve(info("/r/a", branch("main")));
    await tick();
    b.calls.branches[1].d.resolve([ref("main"), ref("dev")]);
    await tick();
    await b.started(1);
    expect(b.s.getState().list).toBe(old);
    expect(b.s.getState().count).toBe(2);
    await b.page(1, [linked(9, 1), linked(1, 2)], false);
    const fresh = b.s.getState().list;
    expect(fresh).not.toBe(old);
    expect(fresh.state.rows).toBe(2);
    expect(fresh.rows.length).toBe(2);
    expect(fresh.rows.rowAt(0).through).toEqual([]);
    expect(old.rows.length).toBe(2);
  });

  it("select and retry restart the layout from an empty state", async () => {
    const b = await loaded();
    await b.started(0);
    await b.page(0, [linked(1, 2), linked(2, 3)], false);
    void b.s.getState().select("refs/heads/dev");
    await tick();
    expect(b.s.getState().count).toBe(0);
    expect(b.s.getState().list.rows.length).toBe(0);
    await b.started(1);
    await b.page(1, [linked(5, 6)], false);
    expect(b.s.getState().list.state).toEqual({ lanes: [commit(6).oid], width: 1, rows: 1 });
    void b.s.getState().loadMore();
    await tick();
    b.calls.commits[2].d.reject(err("git_timeout"));
    await tick();
    void b.s.getState().retry();
    await tick();
    expect(b.s.getState().list.state.rows).toBe(0);
    await b.started(2);
    await b.page(3, [linked(5, 6)], false);
    expect(b.s.getState().list.state).toEqual({ lanes: [commit(6).oid], width: 1, rows: 1 });
  });

  it("a boundary commit sets shallow; a new session clears it", async () => {
    const b = await loaded();
    await b.started(0);
    await b.page(0, [linked(1, 2)], false);
    expect(b.s.getState().shallow).toBe(false);
    void b.s.getState().loadMore();
    await tick();
    await b.page(1, [{ ...commit(2), boundary: true }], true);
    expect(b.s.getState().shallow).toBe(true);
    expect(b.s.getState().list.rows.rowAt(1).outs).toEqual([]);
    void b.s.getState().select("refs/heads/dev");
    await tick();
    expect(b.s.getState().shallow).toBe(false);
  });
});

describe("selection and keyboard moves (M4)", () => {
  const sel = (s: HistoryStore) => s.getState().selection?.commit.subject ?? null;
  async function firstPage(commits = [commit(1), commit(2), commit(3)], done = false) {
    const b = await loaded();
    await b.started(0);
    await b.page(0, commits, done);
    return b;
  }

  it("move without a selection starts at the first visible row and clamps at both ends", async () => {
    const { s } = await firstPage();
    s.getState().move(1);
    expect(sel(s)).toBe("c1");
    expect(s.getState().drawer).toBe(true);
    s.getState().move(-1);
    expect(sel(s)).toBe("c1");
    s.getState().move(1);
    s.getState().move(1);
    s.getState().move(1);
    expect(sel(s)).toBe("c3");
    s.setState({ selection: null });
    s.getState().reportFirstVisible(1);
    s.getState().move(-1);
    expect(sel(s)).toBe("c2");
  });

  it("closeDrawer keeps the selection; a move opens the drawer again", async () => {
    const { s } = await firstPage();
    s.getState().selectAt(1);
    s.getState().closeDrawer();
    expect(s.getState().drawer).toBe(false);
    expect(sel(s)).toBe("c2");
    s.getState().move(1);
    expect(s.getState().drawer).toBe(true);
    expect(sel(s)).toBe("c3");
  });

  it("after a refresh moved the row, move finds it by OID", async () => {
    const b = await firstPage();
    const { s } = b;
    s.getState().selectAt(1);
    void s.getState().refresh();
    await tick();
    b.calls.info[0].d.resolve(info("/r/a", branch("main")));
    await tick();
    b.calls.branches[1].d.resolve([ref("main"), ref("dev")]);
    await tick();
    await b.started(1);
    await b.page(1, [commit(9), commit(1), commit(2), commit(3)], false);
    expect(sel(s)).toBe("c2");
    expect(s.getState().drawer).toBe(true);
    s.getState().move(1);
    expect(s.getState().selection).toMatchObject({ index: 3, commit: { subject: "c3" } });
  });

  it("a selection whose row is not loaded (deep or force-pushed away) moves to the first visible row", async () => {
    const { s } = await firstPage();
    s.setState({ selection: { commit: commit(10_000), index: 10_000 }, drawer: true });
    s.getState().reportFirstVisible(2);
    s.getState().move(1);
    expect(sel(s)).toBe("c3");
  });

  it("after a retry of a failed page, moves work on the new list", async () => {
    const b = await firstPage([commit(1), commit(2)]);
    const { s } = b;
    s.getState().selectAt(0);
    void s.getState().loadMore();
    b.calls.commits[1].d.reject(err("git_failed"));
    await tick();
    expect(s.getState().error).not.toBeNull();
    void s.getState().retry();
    await tick();
    await b.started(1);
    await b.page(2, [commit(1), commit(2), commit(3)], false);
    s.getState().move(1);
    expect(sel(s)).toBe("c2");
  });

  it("select(rev) clears the selection and closes the drawer; refresh keeps both", async () => {
    const b = await firstPage();
    b.s.getState().selectAt(0);
    void b.s.getState().refresh();
    await tick();
    expect(sel(b.s)).toBe("c1");
    expect(b.s.getState().drawer).toBe(true);
    void b.s.getState().select("refs/heads/dev");
    expect(b.s.getState().selection).toBeNull();
    expect(b.s.getState().drawer).toBe(false);
  });

  it("loadMore while a page is in flight returns that page's promise and sends no second request", async () => {
    const b = await firstPage([commit(1), commit(2)]);
    const first = b.s.getState().loadMore();
    const second = b.s.getState().loadMore();
    expect(b.calls.commits).toHaveLength(2);
    let settled = false;
    void second.then(() => (settled = true));
    await tick();
    expect(settled).toBe(false);
    b.calls.commits[1].d.resolve({ commits: [commit(3)], done: false });
    await Promise.all([first, second]);
    expect(b.s.getState().count).toBe(3);
    expect(b.calls.commits).toHaveLength(2);
  });
});

describe("parent search (selectOid, M4)", () => {
  const sel = (s: HistoryStore) => s.getState().selection?.commit.subject ?? null;
  async function firstPage(commits = [commit(1), commit(2)], done = false) {
    const b = await loaded();
    await b.started(0);
    await b.page(0, commits, done);
    return b;
  }
  const oid = (i: number) => commit(i).oid;

  it("a loaded row is selected at once", async () => {
    const { s, calls } = await firstPage();
    await s.getState().selectOid(oid(2));
    expect(sel(s)).toBe("c2");
    expect(calls.commits).toHaveLength(1);
  });

  it("waits for a scroll-triggered page, then loads pages until the row is loaded", async () => {
    const b = await firstPage();
    void b.s.getState().loadMore();
    const search = b.s.getState().selectOid(oid(5));
    let timer = false;
    setTimeout(() => (timer = true), 0);
    await tick();
    expect(timer).toBe(true);
    expect(b.calls.commits).toHaveLength(2);
    expect(b.s.getState().finding).toBe(true);
    await b.page(1, [commit(3)], false);
    expect(b.calls.commits).toHaveLength(3);
    expect(b.calls.commits[2].args[1]).toBe(3);
    await b.page(2, [commit(4), commit(5)], false);
    await search;
    expect(sel(b.s)).toBe("c5");
    expect(b.s.getState().finding).toBe(false);
    expect(b.calls.commits).toHaveLength(3);
  });

  it("sets findFailed when the list ends without the row", async () => {
    const b = await firstPage();
    const search = b.s.getState().selectOid(oid(9));
    await tick();
    await b.page(1, [commit(3)], true);
    await search;
    expect(b.s.getState().findFailed).toBe(NOT_LOADED);
    expect(b.s.getState().finding).toBe(false);
    expect(b.calls.commits).toHaveLength(2);
  });

  it("sets findFailed on a page error", async () => {
    const b = await firstPage();
    const search = b.s.getState().selectOid(oid(9));
    await tick();
    b.calls.commits[1].d.reject(err("git_failed"));
    await search;
    expect(b.s.getState().findFailed).toBe(NOT_LOADED);
  });

  it("stops on a newer selection, and loads no more pages", async () => {
    const b = await firstPage();
    const search = b.s.getState().selectOid(oid(9));
    await tick();
    b.s.getState().selectAt(0);
    await b.page(1, [commit(3)], false);
    await search;
    expect(sel(b.s)).toBe("c1");
    expect(b.calls.commits).toHaveLength(2);
    expect(b.s.getState().finding).toBe(false);
    expect(b.s.getState().findFailed).toBeNull();
  });

  it("stops on a branch change", async () => {
    const b = await firstPage();
    const search = b.s.getState().selectOid(oid(9));
    await tick();
    void b.s.getState().select("refs/heads/dev");
    await b.page(1, [commit(3)], false);
    await search;
    expect(b.s.getState().selection).toBeNull();
    expect(b.s.getState().finding).toBe(false);
    expect(b.calls.commits).toHaveLength(2);
  });

  it("stops on a refresh that replaces the session", async () => {
    const b = await firstPage();
    const search = b.s.getState().selectOid(oid(9));
    await tick();
    void b.s.getState().refresh();
    await b.page(1, [commit(3)], false);
    await search;
    expect(b.s.getState().finding).toBe(false);
    expect(b.calls.commits).toHaveLength(2);
  });

  it("during a held refresh: no loadMore loop, timers run, it can stop, and the wait settles", async () => {
    const b = await firstPage();
    const listeners = new Set<unknown>();
    const subscribe = b.s.subscribe;
    b.s.subscribe = (fn) => {
      const un = subscribe(fn);
      listeners.add(un);
      return () => {
        listeners.delete(un);
        un();
      };
    };
    void b.s.getState().refresh();
    await tick();
    b.calls.info[0].d.resolve(info("/r/a", branch("main")));
    await tick();
    b.calls.branches[1].d.resolve([ref("main"), ref("dev")]);
    await tick();
    expect(b.calls.start).toHaveLength(2);
    const search = b.s.getState().selectOid(oid(9));
    let timer = false;
    setTimeout(() => (timer = true), 0);
    await tick();
    await tick();
    expect(timer).toBe(true);
    expect(b.calls.commits).toHaveLength(1);
    expect(listeners.size).toBe(1);
    // No watched field changes: the stop alone settles the wait and removes the listener.
    b.s.getState().closeDrawer();
    b.s.getState().selectAt(0);
    await search;
    expect(listeners.size).toBe(0);
    expect(b.s.getState().finding).toBe(false);
  });

  it("during a held refresh it continues on the new list after the new first page", async () => {
    const b = await firstPage();
    void b.s.getState().refresh();
    await tick();
    b.calls.info[0].d.resolve(info("/r/a", branch("main")));
    await tick();
    b.calls.branches[1].d.resolve([ref("main"), ref("dev")]);
    await tick();
    const search = b.s.getState().selectOid(oid(5));
    await tick();
    expect(b.calls.commits).toHaveLength(1);
    await b.started(1);
    expect(b.calls.commits).toHaveLength(2);
    await b.page(1, [commit(4), commit(1)], false);
    expect(b.calls.commits).toHaveLength(3);
    await b.page(2, [commit(5)], false);
    await search;
    expect(sel(b.s)).toBe("c5");
    expect(b.calls.commits).toHaveLength(3);
  });

  it("closing the drawer while the search waits for a page stops it (batch 1 review)", async () => {
    const b = await firstPage();
    b.s.getState().selectAt(0);
    let settled = false;
    const search = b.s
      .getState()
      .selectOid(oid(3))
      .then(() => (settled = true));
    await tick();
    expect(b.calls.commits).toHaveLength(2);
    b.s.getState().closeDrawer();
    await tick();
    expect(settled).toBe(true);
    expect(b.s.getState().finding).toBe(false);
    await b.page(1, [commit(3)], false);
    await search;
    expect(b.s.getState().drawer).toBe(false);
    expect(sel(b.s)).toBe("c1");
    expect(b.calls.commits).toHaveLength(2);
  });

  it("closing the drawer while the search waits during a held refresh stops it and removes its listener", async () => {
    const b = await firstPage();
    b.s.getState().selectAt(0);
    const listeners = new Set<unknown>();
    const subscribe = b.s.subscribe;
    b.s.subscribe = (fn) => {
      const un = subscribe(fn);
      listeners.add(un);
      return () => {
        listeners.delete(un);
        un();
      };
    };
    void b.s.getState().refresh();
    await tick();
    b.calls.info[0].d.resolve(info("/r/a", branch("main")));
    await tick();
    b.calls.branches[1].d.resolve([ref("main"), ref("dev")]);
    await tick();
    const search = b.s.getState().selectOid(oid(9));
    await tick();
    expect(listeners.size).toBe(1);
    b.s.getState().closeDrawer();
    await search;
    expect(listeners.size).toBe(0);
    expect(sel(b.s)).toBe("c1");
    expect(b.s.getState().drawer).toBe(false);
    await b.started(1);
    await b.page(1, [commit(9)], false);
    expect(sel(b.s)).toBe("c1");
    expect(b.s.getState().drawer).toBe(false);
  });

  it("dispose stops a search", async () => {
    const b = await firstPage();
    const search = b.s.getState().selectOid(oid(9));
    await tick();
    b.s.getState().dispose();
    await search;
    await b.page(1, [commit(3)], false);
    expect(b.calls.commits).toHaveLength(2);
  });
});

describe("range selection (docs/plans/completed/multi-commit-diff.md, Task 2)", () => {
  const subjects = (s: HistoryStore) =>
    selectedRange(s.getState())?.commits.map((c) => c.subject) ?? null;
  async function firstPage(commits = [commit(1), commit(2), commit(3), commit(4)]) {
    const b = await loaded();
    await b.started(0);
    await b.page(0, commits, false);
    return b;
  }

  it("⇧-click extends from the selection in both directions; newest is the top row", async () => {
    const { s } = await firstPage();
    s.getState().selectAt(1);
    s.getState().extendAt(3);
    expect(subjects(s)).toEqual(["c2", "c3", "c4"]);
    expect(selectedRange(s.getState())).toMatchObject({
      newest: { subject: "c2" },
      oldest: { subject: "c4" },
    });
    s.getState().extendAt(0);
    expect(subjects(s)).toEqual(["c1", "c2"]);
    expect(s.getState().selection?.commit.subject).toBe("c1");
  });

  it("⇧-click without a selection is a plain click", async () => {
    const { s } = await firstPage();
    s.getState().extendAt(2);
    expect(s.getState().selection?.index).toBe(2);
    expect(s.getState().rangeAnchor).toBeNull();
    expect(s.getState().drawer).toBe(true);
  });

  it("extend clamps at both ends and shrinking through the anchor gives one commit", async () => {
    const { s } = await firstPage();
    s.getState().selectAt(2);
    s.getState().extend(1);
    s.getState().extend(1);
    s.getState().extend(1);
    expect(subjects(s)).toEqual(["c3", "c4"]);
    s.getState().extend(-1);
    expect(selectedRange(s.getState())).toBeNull();
    expect(s.getState().rangeAnchor).toBeNull();
    s.getState().extend(-1);
    s.getState().extend(-1);
    s.getState().extend(-1);
    expect(subjects(s)).toEqual(["c1", "c2", "c3"]);
  });

  it("selectAt, move and closeDrawer end the range", async () => {
    const { s } = await firstPage();
    const ranged = () => {
      s.getState().selectAt(0);
      s.getState().extendAt(2);
      expect(s.getState().rangeAnchor).not.toBeNull();
    };
    ranged();
    s.getState().selectAt(1);
    expect(s.getState().rangeAnchor).toBeNull();
    ranged();
    s.getState().move(1);
    expect(s.getState().rangeAnchor).toBeNull();
    ranged();
    s.getState().closeDrawer();
    expect(s.getState().rangeAnchor).toBeNull();
  });

  it.each(["retry", "select"] as const)("%s ends the range", async (action) => {
    const { s } = await firstPage();
    s.getState().selectAt(0);
    s.getState().extendAt(2);
    if (action === "retry") void s.getState().retry();
    else void s.getState().select("refs/heads/dev");
    expect(s.getState().rangeAnchor).toBeNull();
  });

  it("a new list from a refresh ends the range, also one made on the old list during the refresh", async () => {
    const b = await firstPage();
    const { s } = b;
    s.getState().selectAt(0);
    void s.getState().refresh();
    await tick();
    s.getState().extendAt(2);
    expect(subjects(s)).toEqual(["c1", "c2", "c3"]);
    b.calls.info[0].d.resolve(info("/r/a", branch("main")));
    await tick();
    b.calls.branches[1].d.resolve([ref("main"), ref("dev")]);
    await tick();
    await b.started(1);
    await b.page(1, [commit(9), commit(1), commit(2), commit(3)], false);
    expect(s.getState().rangeAnchor).toBeNull();
    expect(selectedRange(s.getState())).toBeNull();
    expect(s.getState().selection?.commit.subject).toBe("c3");
  });

  it("a page appended to the same list keeps the range", async () => {
    const b = await firstPage([commit(1), commit(2)]);
    const { s } = b;
    s.getState().selectAt(0);
    s.getState().extendAt(1);
    void s.getState().loadMore();
    await b.page(1, [commit(3), commit(4)], false);
    expect(subjects(s)).toEqual(["c1", "c2"]);
    s.getState().extend(1);
    expect(subjects(s)).toEqual(["c1", "c2", "c3"]);
  });

  it("extendAt ends a pending parent search", async () => {
    const { s } = await firstPage();
    s.getState().selectAt(0);
    void s.getState().selectOid("f".repeat(40));
    await tick();
    expect(s.getState().finding).toBe(true);
    s.getState().extendAt(2);
    expect(s.getState().finding).toBe(false);
    await tick();
    expect(subjects(s)).toEqual(["c1", "c2", "c3"]);
  });

  it("selectedRange returns the same object while the list and the ends stay", async () => {
    const { s } = await firstPage();
    s.getState().selectAt(0);
    s.getState().extendAt(3);
    const a = selectedRange(s.getState());
    s.setState({ drawerWidth: 500 });
    expect(selectedRange(s.getState())).toBe(a);
    s.getState().extendAt(2);
    expect(selectedRange(s.getState())).not.toBe(a);
  });
});

describe("range anchor after a refresh (Codex msg-007 item 1)", () => {
  const subjects = (s: HistoryStore) =>
    selectedRange(s.getState())?.commits.map((c) => c.subject) ?? null;
  async function refreshedTo(rows: Commit[]) {
    const b = await loaded();
    await b.started(0);
    await b.page(0, [commit(1), commit(2), commit(3)], false);
    b.s.getState().selectAt(1);
    void b.s.getState().refresh();
    await tick();
    b.calls.info[0].d.resolve(info("/r/a", branch("main")));
    await tick();
    b.calls.branches[1].d.resolve([ref("main"), ref("dev")]);
    await tick();
    await b.started(1);
    await b.page(1, rows, false);
    return b.s;
  }

  it("⇧↓ after a prepend starts at the selection's new row", async () => {
    const s = await refreshedTo([commit(9), commit(1), commit(2), commit(3)]);
    s.getState().extend(1);
    expect(subjects(s)).toEqual(["c2", "c3"]);
  });

  it("⇧-click after a prepend starts at the selection's new row", async () => {
    const s = await refreshedTo([commit(9), commit(1), commit(2), commit(3)]);
    s.getState().extendAt(3);
    expect(subjects(s)).toEqual(["c2", "c3"]);
  });

  it("⇧-click when the selected commit was force-pushed away selects the clicked row alone", async () => {
    const s = await refreshedTo([commit(9), commit(1), commit(3)]);
    s.getState().extendAt(2);
    expect(s.getState().rangeAnchor).toBeNull();
    expect(s.getState().selection).toMatchObject({ index: 2, commit: { subject: "c3" } });
  });
});
