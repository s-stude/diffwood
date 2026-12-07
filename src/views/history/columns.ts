// Column widths of the commit table from its width (docs/plans/m3-graph.md, Design → Table width).

export const LANE = 14;
export const MAX_CAP = 16;
export const MIN_CAP = 4;
export const MESSAGE_MIN = 240;
export const AUTHOR = 140;
export const DATE = 112;
export const HASH = 84;
export const REFS = 200;
export const REFS_NARROW = 120;
// Room for the "Graph" header and its toggle; the drawing itself can be narrower.
export const GRAPH_MIN = 72;

export type Columns = {
  // Lanes drawn before the cut (all lanes when expanded).
  cap: number;
  graph: number;
  refs: number;
  author: boolean;
  hash: boolean;
  // Width of the row content; more than the table width only when expanded.
  minWidth: number;
};

export const graphWidth = (lanes: number) => LANE + LANE * Math.max(1, lanes);

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function columnsFor(width: number, lanes: number, expanded: boolean): Columns {
  const steps = [
    { author: true, hash: true, refs: REFS },
    { author: false, hash: true, refs: REFS },
    { author: false, hash: false, refs: REFS },
    { author: false, hash: false, refs: REFS_NARROW },
  ];
  const fixed = (s: (typeof steps)[number]) =>
    DATE + s.refs + (s.author ? AUTHOR : 0) + (s.hash ? HASH : 0);
  const fitGraph = Math.max(GRAPH_MIN, graphWidth(Math.min(lanes, MAX_CAP)));
  const step = steps.find((s) => MESSAGE_MIN + fixed(s) + fitGraph <= width) ?? steps[3];
  const room = Math.floor((width - MESSAGE_MIN - fixed(step) - LANE) / LANE);
  const cap = expanded ? Math.max(1, lanes) : clamp(room, MIN_CAP, MAX_CAP);
  const graph = Math.max(GRAPH_MIN, graphWidth(Math.min(lanes, cap)));
  return { ...step, cap, graph, minWidth: MESSAGE_MIN + fixed(step) + graph };
}
