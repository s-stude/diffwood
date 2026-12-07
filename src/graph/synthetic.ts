// Test helper: seeded random histories in topological order (children before parents).

import type { Commit } from "../services/types";

export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function commit(oid: string, parents: string[] = [], boundary = false): Commit {
  const c: Commit = { oid, parents, author: "A", time: 0, subject: oid };
  if (boundary) c.boundary = true;
  return c;
}

// The list is `git log --topo-order`-like: each commit comes before all of its parents.
export function linear(n: number): Commit[] {
  return Array.from({ length: n }, (_, i) =>
    commit(`c${n - i}`, i === n - 1 ? [] : [`c${n - i - 1}`]),
  );
}

export type SyntheticOptions = {
  commits: number;
  branches?: number;
  merge?: number;
  octopus?: number;
  shared?: number;
  boundaries?: number;
  roots?: number;
};

export function synthetic(seed: number, o: SyntheticOptions): Commit[] {
  const r = rng(seed);
  const pick = <T>(xs: readonly T[]): T => xs[Math.floor(r() * xs.length)];
  const made: { oid: string; parents: string[] }[] = [];
  const heads: string[] = [];
  for (let i = 0; i < o.commits; i++) {
    const oid = `s${seed}-${i}`;
    let parents: string[] = [];
    if (made.length > 0 && r() >= (o.roots ?? 0)) {
      const base = r() < (o.shared ?? 0.1) ? pick(made).oid : pick(heads);
      parents = [base];
      const extra =
        r() < (o.octopus ?? 0) ? 2 + Math.floor(r() * 4) : r() < (o.merge ?? 0.2) ? 1 : 0;
      for (let k = 0; k < extra; k++) {
        const p = r() < 0.7 ? pick(heads) : pick(made).oid;
        if (!parents.includes(p)) parents.push(p);
      }
      for (const p of parents) {
        const h = heads.indexOf(p);
        if (h !== -1) heads.splice(h, 1);
      }
    }
    heads.push(oid);
    while (heads.length > (o.branches ?? 6)) heads.shift();
    if (heads.length === 0) heads.push(oid);
    made.push({ oid, parents });
  }
  const out = made.reverse().map((m) => commit(m.oid, m.parents));
  const cuts = o.boundaries ?? 0;
  for (let k = 0; k < cuts; k++) {
    const c = pick(out);
    if (c.parents.length > 0) {
      c.parents = [];
      c.boundary = true;
    }
  }
  return out;
}
