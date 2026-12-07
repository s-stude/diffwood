// Test helper: checks graph rows against the commits, not against the layout's own state.
// It replays the edges: every out-edge opens a lane to its parent, and that lane must pass every
// row in `through` until it arrives at the parent's row as `col` or as an in-edge.

import type { Commit } from "../services/types";
import { BOUNDARY, type Row } from "./rows";

export function checkGraph(
  commits: readonly Commit[],
  rowAt: (i: number) => Row,
  complete = true,
): string[] {
  const errors: string[] = [];
  const open = new Map<number, string>();
  const sorted = (xs: Iterable<number>) => [...xs].sort((a, b) => a - b).join(",");
  commits.forEach((c, r) => {
    const row = rowAt(r);
    const at = `row ${r} (${c.oid})`;

    if (sorted(row.through) !== sorted(open.keys())) {
      errors.push(
        `${at}: through [${sorted(row.through)}] but open lanes [${sorted(open.keys())}]`,
      );
    }
    const ending = new Set<number>();
    for (const [lane, target] of open) if (target === c.oid) ending.add(lane);
    const arrive = new Set(row.ins);
    if (open.has(row.col)) arrive.add(row.col);
    if (row.ins.length !== new Set(row.ins).size || row.ins.includes(row.col)) {
      errors.push(`${at}: in-edges [${row.ins}] repeat or contain col ${row.col}`);
    }
    for (const lane of arrive) {
      if (open.get(lane) !== c.oid) {
        errors.push(
          `${at}: lane ${lane} enters the node but waits for ${open.get(lane) ?? "nothing"}`,
        );
      }
    }
    for (const lane of ending) {
      if (!arrive.has(lane)) errors.push(`${at}: lane ${lane} waits for this commit but passes by`);
    }
    for (const lane of arrive) open.delete(lane);

    const parents = [...new Set(c.parents)];
    if ((row.flags & BOUNDARY) !== 0 && row.outs.length > 0) {
      errors.push(`${at}: boundary row has out-edges`);
    }
    if (row.outs.length !== parents.length) {
      errors.push(`${at}: ${row.outs.length} out-edges for ${parents.length} parents`);
    }
    row.outs.forEach((lane, k) => {
      const p = parents[k];
      if (p === undefined) return;
      const waiting = open.get(lane);
      if (waiting !== undefined && waiting !== p) {
        errors.push(`${at}: out-edge to ${p} joins lane ${lane}, which waits for ${waiting}`);
      }
      open.set(lane, p);
    });
  });
  if (complete && open.size > 0) {
    errors.push(`after the last row: lanes [${sorted(open.keys())}] are still open`);
  }
  return errors;
}
