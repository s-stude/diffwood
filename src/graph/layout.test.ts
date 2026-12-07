import { describe, expect, it } from "vitest";
import type { Commit } from "../services/types";
import { checkGraph } from "./check";
import { emptyLayout, layoutPage, type LayoutState } from "./layout";
import { BOUNDARY, GraphRows, MERGE, TIP, type Row } from "./rows";
import { commit, linear, rng, synthetic } from "./synthetic";

function paged(commits: readonly Commit[], sizes: (i: number) => number) {
  const rows = new GraphRows();
  let state: LayoutState = emptyLayout;
  for (let at = 0, i = 0; at < commits.length; i++) {
    const n = Math.max(1, sizes(i));
    const page = layoutPage(commits.slice(at, at + n), state);
    rows.append(page.rows);
    state = page.state;
    at += n;
  }
  return { rows, state };
}

function whole(commits: readonly Commit[]) {
  return paged(commits, () => commits.length);
}

function allRows(rows: GraphRows): Row[] {
  return Array.from({ length: rows.length }, (_, i) => rows.rowAt(i));
}

function expectPagedEqualsWhole(commits: readonly Commit[], sizes: (i: number) => number) {
  const a = whole(commits);
  const b = paged(commits, sizes);
  expect(allRows(b.rows)).toEqual(allRows(a.rows));
  expect(b.state).toEqual(a.state);
}

function expectValid(commits: readonly Commit[], complete = true) {
  const { rows } = whole(commits);
  expect(checkGraph(commits, (i) => rows.rowAt(i), complete)).toEqual([]);
}

// m merges side into main; side and main share base; o is an octopus of three branches.
const merges: Commit[] = [
  commit("m", ["c4", "s1"]),
  commit("c4", ["c3"]),
  commit("s1", ["c2"]),
  commit("c3", ["c2"]),
  commit("c2", ["c1"]),
  commit("c1"),
];

const octopus = (n: number): Commit[] => {
  const tips = Array.from({ length: n }, (_, i) => `b${i}`);
  return [commit("o", tips), ...tips.map((t) => commit(t, ["base"])), commit("base")];
};

// x's second parent `p` already has a lane (from y), so x's out-edge joins it.
const secondParentHasLane: Commit[] = [
  commit("y", ["p"]),
  commit("x", ["q", "p"]),
  commit("q", ["p"]),
  commit("p"),
];

const boundaries: Commit[] = [
  commit("m", ["a", "b"]),
  commit("a", [], true),
  commit("b", ["c"]),
  commit("c", [], true),
];

const fixed: [string, Commit[]][] = [
  ["linear", linear(30)],
  ["merges", merges],
  ["shared parents", synthetic(7, { commits: 120, shared: 0.6 })],
  ["octopus of 3", octopus(3)],
  ["octopus of 5", octopus(5)],
  ["second parent has a lane", secondParentHasLane],
  ["boundaries", boundaries],
];

describe("layoutPage", () => {
  it.each(fixed)(
    "%s: paged layout equals whole-list layout for page sizes 1, 2, 500 and random",
    (_, cs) => {
      for (const size of [1, 2, 500]) expectPagedEqualsWhole(cs, () => size);
      const r = rng(cs.length);
      expectPagedEqualsWhole(cs, () => 1 + Math.floor(r() * 7));
    },
  );

  it.each(fixed)("%s: the validator passes", (_, cs) => expectValid(cs));

  it("200 random histories: paged equals whole and the validator passes", () => {
    for (let seed = 1; seed <= 200; seed++) {
      const r = rng(seed * 31);
      const cs = synthetic(seed, {
        commits: 20 + Math.floor(r() * 200),
        branches: 1 + Math.floor(r() * 12),
        merge: r() * 0.5,
        octopus: r() * 0.05,
        shared: r() * 0.3,
        boundaries: Math.floor(r() * 4),
        roots: r() * 0.02,
      });
      const { rows } = whole(cs);
      expect(
        checkGraph(cs, (i) => rows.rowAt(i)),
        `seed ${seed}`,
      ).toEqual([]);
      expectPagedEqualsWhole(cs, () => 1 + Math.floor(r() * 60));
    }
  });

  it("a merge has a curve to a second lane and the right flags", () => {
    const { rows, state } = whole(merges);
    expect(rows.rowAt(0)).toEqual({
      col: 0,
      flags: MERGE | TIP,
      through: [],
      ins: [],
      outs: [0, 1],
    });
    expect(rows.rowAt(2)).toEqual({ col: 1, flags: 0, through: [0, 1], ins: [], outs: [1] });
    expect(rows.rowAt(3)).toEqual({ col: 0, flags: 0, through: [0, 1], ins: [], outs: [1] });
    expect(rows.rowAt(4)).toEqual({ col: 1, flags: 0, through: [1], ins: [], outs: [1] });
    expect(state).toEqual({ lanes: [], width: 2, rows: 6 });
  });

  it("a first parent that already has a lane joins it", () => {
    const { rows } = whole(secondParentHasLane);
    expect(rows.rowAt(1)).toEqual({
      col: 1,
      flags: MERGE | TIP,
      through: [0],
      ins: [],
      outs: [1, 0],
    });
    expect(rows.rowAt(2).outs).toEqual([0]);
  });

  it("an octopus of 5 has one out-edge per parent, in parent order; its branches join one lane", () => {
    const { rows } = whole(octopus(5));
    expect(rows.rowAt(0).outs).toEqual([0, 1, 2, 3, 4]);
    expect(rows.rowAt(3)).toEqual({ col: 2, flags: 0, through: [0, 2, 3, 4], ins: [], outs: [0] });
    expect(rows.rowAt(6)).toEqual({ col: 0, flags: 0, through: [0], ins: [], outs: [] });
  });

  it("a boundary row has the flag and no out-edges, and opens no lane", () => {
    const { rows, state } = whole(boundaries);
    expect(rows.rowAt(1)).toEqual({ col: 0, flags: BOUNDARY, through: [0, 1], ins: [], outs: [] });
    expect(rows.rowAt(3).flags & BOUNDARY).toBe(BOUNDARY);
    expect(state.lanes).toEqual([]);
  });

  it("keeps the lane of a parent that is on the next page (the mock dropped it)", () => {
    const first = layoutPage([commit("child", ["parent"])], emptyLayout);
    expect(first.rows[0].outs).toEqual([0]);
    expect(first.state.lanes).toEqual(["parent"]);
    const second = layoutPage([commit("parent")], first.state);
    expect(second.rows[0]).toEqual({ col: 0, flags: 0, through: [0], ins: [], outs: [] });
    expect(second.state.lanes).toEqual([]);
  });

  it("does not change the previous state", () => {
    const first = layoutPage(merges.slice(0, 2), emptyLayout);
    const copy = structuredClone(first.state);
    layoutPage(merges.slice(2), first.state);
    expect(first.state).toEqual(copy);
  });

  it("a lane number of 65 536 does not wrap", () => {
    const lanes = Array.from({ length: 65536 }, (_, i) => `busy${i}`);
    const page = layoutPage([commit("new", ["p"])], { lanes, width: 65536, rows: 0 });
    const rows = new GraphRows();
    rows.append(page.rows);
    expect(rows.rowAt(0).col).toBe(65536);
    expect(rows.rowAt(0).outs).toEqual([65536]);
    expect(rows.rowAt(0).through).toHaveLength(65536);
    expect(page.state.width).toBe(65537);
  });
});

describe("checkGraph finds broken rows", () => {
  const cs = synthetic(3, { commits: 80, merge: 0.4, branches: 5 });
  const { rows } = whole(cs);
  const target = cs.findIndex((c, i) => i > 5 && c.parents.length > 1);

  function broken(change: (r: Row) => Row, at = target) {
    return checkGraph(cs, (i) => (i === at ? change(rows.rowAt(i)) : rows.rowAt(i)));
  }

  it("the unchanged rows pass", () => {
    expect(target).toBeGreaterThan(0);
    expect(checkGraph(cs, (i) => rows.rowAt(i))).toEqual([]);
  });

  it("an out-edge removed", () => {
    expect(broken((r) => ({ ...r, outs: r.outs.slice(0, -1) }))).not.toEqual([]);
  });

  it("an edge moved to another lane", () => {
    expect(
      broken((r) => ({ ...r, outs: [r.outs[0], r.outs[1] + 1, ...r.outs.slice(2)] })),
    ).not.toEqual([]);
  });

  it("a through line broken", () => {
    const at = cs.findIndex((_, i) => rows.rowAt(i).through.length > 1);
    expect(broken((r) => ({ ...r, through: r.through.slice(1) }), at)).not.toEqual([]);
  });

  it("an extra in-edge", () => {
    const at = cs.findIndex((_, i) => {
      const r = rows.rowAt(i);
      return r.through.some((l) => l !== r.col && !r.ins.includes(l));
    });
    expect(
      broken(
        (r) => ({
          ...r,
          ins: [...r.ins, r.through.find((l) => l !== r.col && !r.ins.includes(l))!],
        }),
        at,
      ),
    ).not.toEqual([]);
  });

  it("a lane still open after a complete history", () => {
    expect(checkGraph(cs.slice(0, -1), (i) => rows.rowAt(i))).not.toEqual([]);
    expect(checkGraph(cs.slice(0, 1), (i) => rows.rowAt(i), false)).toEqual([]);
  });
});

describe("GraphRows", () => {
  it("bytes() counts the allocated capacity and grows by doubling", () => {
    const rows = new GraphRows();
    const empty = rows.bytes();
    expect(empty).toBeGreaterThan(0);
    rows.append(allRows(whole(linear(1000)).rows));
    expect(rows.length).toBe(1000);
    expect(rows.bytes()).toBeGreaterThan(empty);
    expect(rows.bytes()).toBeLessThan(1000 * 64);
  });

  it("rowAt outside the rows throws", () => {
    expect(() => new GraphRows().rowAt(0)).toThrow(RangeError);
  });
});
