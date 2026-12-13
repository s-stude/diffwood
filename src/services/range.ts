import type { Commit, RangeArg } from "./types";

// A range with its selection identity (docs/plans/completed/multi-commit-diff.md, Design → Selection
// identity): the same end commits can stand for other rows in another history, so caches, tabs
// and request matching use `id`, which covers every selected OID.
export type CommitRange = RangeArg & { id: string };

// Two 32-bit FNV-1a hashes with different offsets: a 64-bit key, no BigInt.
export function selectionId(oids: readonly string[]): string {
  let a = 0x811c9dc5;
  let b = 0x01000193 ^ 0x5bd1e995;
  for (const oid of oids) {
    for (let i = 0; i <= oid.length; i++) {
      const c = i < oid.length ? oid.charCodeAt(i) : 10;
      a = Math.imul(a ^ c, 0x01000193);
      b = Math.imul(b ^ c, 0x01000193);
    }
  }
  const hex = (n: number) => (n >>> 0).toString(16).padStart(8, "0");
  return `${oids.length}:${hex(a)}${hex(b)}`;
}

export function commitRange(commits: readonly Commit[]): CommitRange {
  const oids = commits.map((c) => c.oid);
  return { oldest: oids[oids.length - 1], commits: oids, id: selectionId(oids) };
}

export const rangeArg = (r: CommitRange): RangeArg => ({ oldest: r.oldest, commits: r.commits });

// The terminal command for the same comparison; a root-inclusive range uses the empty tree.
export function diffCommand(base: string | null, newest: string): string {
  return `git diff ${base ?? "$(git hash-object -t tree /dev/null)"} ${newest}`;
}
