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
import { createHistoryStore, type HistoryDeps } from "./history";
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
