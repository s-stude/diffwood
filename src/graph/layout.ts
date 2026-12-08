// Incremental lane layout, one page at a time (ADR-003; docs/plans/completed/m3-graph.md, Design → Layout).
// No step looks ahead, so the rows of a page never depend on later pages.

import type { Commit } from "../services/types";
import { BOUNDARY, MERGE, TIP, type Row } from "./rows";

export type LayoutState = {
  readonly lanes: readonly (string | null)[];
  width: number;
  rows: number;
};

export type PageRows = Row[];

export const emptyLayout: LayoutState = { lanes: [], width: 0, rows: 0 };

function freeLane(lanes: (string | null)[]): number {
  const i = lanes.indexOf(null);
  if (i !== -1) return i;
  lanes.push(null);
  return lanes.length - 1;
}

export function layoutPage(
  commits: readonly Commit[],
  prev: LayoutState,
): { rows: PageRows; state: LayoutState } {
  const lanes = prev.lanes.slice();
  let width = prev.width;
  const rows: PageRows = [];
  for (const c of commits) {
    const through: number[] = [];
    for (let i = 0; i < lanes.length; i++) if (lanes[i] !== null) through.push(i);
    const before = lanes.length;

    let col = lanes.indexOf(c.oid);
    const tip = col === -1;
    if (tip) col = freeLane(lanes);
    const ins: number[] = [];
    for (let i = col + 1; i < lanes.length; i++) {
      if (lanes[i] === c.oid) {
        ins.push(i);
        lanes[i] = null;
      }
    }
    lanes[col] = null;

    const parents = c.boundary ? [] : [...new Set(c.parents)];
    const outs: number[] = [];
    parents.forEach((p, k) => {
      let j = lanes.indexOf(p);
      if (j === -1) {
        j = k === 0 ? col : freeLane(lanes);
        lanes[j] = p;
      }
      outs.push(j);
    });

    while (lanes.length && lanes[lanes.length - 1] === null) lanes.pop();
    width = Math.max(width, before, lanes.length, col + 1);
    const flags =
      (c.parents.length > 1 ? MERGE : 0) | (c.boundary ? BOUNDARY : 0) | (tip ? TIP : 0);
    rows.push({ col, flags, through, ins, outs });
  }
  return { rows, state: { lanes, width, rows: prev.rows + commits.length } };
}
