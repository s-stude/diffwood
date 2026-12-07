import { memo } from "react";
import { BOUNDARY, MERGE, type GraphRows } from "../../graph/rows";
import { graphWidth, LANE } from "./columns";

const LANE_COLORS = ["#4f74d9", "#9b5fd0", "#d9822b", "#2f9e6e", "#d14d7a", "#3a9fc4"];

const H = 28;
const MID = 14;
const X = (i: number) => 10 + i * 14;

const curve = (x1: number, y1: number, x2: number, y2: number) => {
  if (x1 === x2) return `M${x1} ${y1}L${x2} ${y2}`;
  const m = (y1 + y2) / 2;
  return `M${x1} ${y1}C${x1} ${m} ${x2} ${m} ${x2} ${y2}`;
};

type Props = {
  rows: GraphRows;
  index: number;
  // Lanes shown: lanes at or after this index are cut off.
  lanes: number;
};

// One SVG per row; paths are grouped by color, so a row has at most one path per color.
function GraphCellImpl({ rows, index, lanes }: Props) {
  const r = rows.rowAt(index);
  const paths = new Map<number, string>();
  const add = (lane: number, d: string) => {
    const k = lane % LANE_COLORS.length;
    paths.set(k, (paths.get(k) ?? "") + d);
  };
  const ins = new Set(r.ins);
  for (const lane of r.through) {
    if (lane === r.col) add(lane, `M${X(lane)} 0L${X(lane)} ${MID}`);
    else if (ins.has(lane)) add(lane, curve(X(lane), 0, X(r.col), MID));
    else add(lane, `M${X(lane)} 0L${X(lane)} ${H}`);
  }
  for (const lane of r.ins)
    if (!r.through.includes(lane)) add(lane, curve(X(lane), 0, X(r.col), MID));
  for (const j of r.outs) add(j, curve(X(r.col), MID, X(j), H));

  const width = graphWidth(lanes);
  // Edges are clipped half a lane after the last shown lane, so a hidden lane (the first one at
  // x = 10 + 14 · lanes) never reaches the overflow ring at the right edge.
  const clip = LANE * lanes + 3;
  const color = LANE_COLORS[r.col % LANE_COLORS.length];
  const cut = r.col >= lanes;
  let node;
  if (cut) {
    node = (
      <g data-testid="lane-overflow">
        <title>{`Lane ${r.col + 1} — show all lanes to see it`}</title>
        <circle cx={width - 5} cy={MID} r={3} fill="#ffffff" stroke={color} strokeWidth={1.5} />
      </g>
    );
  } else if (r.flags & MERGE) {
    node = (
      <circle
        cx={X(r.col)}
        cy={MID}
        r={4}
        fill="#ffffff"
        stroke={color}
        strokeWidth={2}
        data-testid="merge-node"
      />
    );
  } else {
    node = <circle cx={X(r.col)} cy={MID} r={4} fill={color} data-testid="node" />;
  }
  return (
    <svg
      width={width}
      height={H}
      className="block shrink-0"
      fill="none"
      strokeWidth={2}
      aria-hidden="true"
    >
      <svg width={clip} height={H} data-testid="lanes">
        {[...paths].map(([k, d]) => (
          <path key={k} d={d} stroke={LANE_COLORS[k]} />
        ))}
      </svg>
      {r.flags & BOUNDARY && !cut ? (
        <g data-testid="boundary">
          <title>More history is not available (shallow clone)</title>
          <path
            d={`M${X(r.col)} ${MID + 5}L${X(r.col)} ${H}`}
            stroke={color}
            strokeDasharray="2 3"
          />
        </g>
      ) : null}
      {node}
    </svg>
  );
}

// Rows never change once written, so a cell redraws only for another list, row or lane count.
export const GraphCell = memo(GraphCellImpl);
