/// <reference types="node" />
// Opt-in: `npm run bench:graph` (GITVIEW_BENCH=1, Node with --expose-gc). Reads real fixtures;
// GITVIEW_BENCH_DIRS=<dir>:<dir> adds other repositories (read only).

import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { Commit } from "../services/types";
import { checkGraph } from "./check";
import { emptyLayout, layoutPage, type LayoutState } from "./layout";
import { GraphRows } from "./rows";

const FIXTURES = [
  "tmp/fixtures/history-50k",
  "tmp/fixtures/graph-wide",
  ...(process.env.GITVIEW_BENCH_DIRS ?? "").split(":").filter(Boolean),
];
const GATE_BYTES = 5_000_000;
const PAGE = 500;

function readLog(dir: string): Commit[] {
  const out = execFileSync(
    "git",
    [
      "-C",
      dir,
      "log",
      "-z",
      "--topo-order",
      "--format=tformat:%H%x00%P%x00%aN%x00%at%x00%s",
      "HEAD",
      "--",
    ],
    { maxBuffer: 1 << 30, env: { ...process.env, GIT_OPTIONAL_LOCKS: "0" } },
  ).toString("utf8");
  const f = out.split("\0");
  const shallowPath = execFileSync("git", ["-C", dir, "rev-parse", "--git-path", "shallow"])
    .toString()
    .trim();
  const file = join(dir, shallowPath);
  const shallow = new Set(
    existsSync(file) ? readFileSync(file, "utf8").split("\n").filter(Boolean) : [],
  );
  const commits: Commit[] = [];
  for (let i = 0; i + 5 <= f.length; i += 5) {
    const parents = f[i + 1] ? f[i + 1].split(" ") : [];
    const c: Commit = {
      oid: f[i],
      parents,
      author: f[i + 2],
      time: Number(f[i + 3]),
      subject: f[i + 4],
    };
    if (parents.length === 0 && shallow.has(c.oid)) c.boundary = true;
    commits.push(c);
  }
  return commits;
}

function run(commits: readonly Commit[], size: number): { rows: GraphRows; state: LayoutState } {
  const rows = new GraphRows();
  let state = emptyLayout;
  for (let at = 0; at < commits.length; at += size) {
    const page = layoutPage(commits.slice(at, at + size), state);
    rows.append(page.rows);
    state = page.state;
  }
  return { rows, state };
}

const gc = (globalThis as { gc?: () => void }).gc;

describe.skipIf(!process.env.GITVIEW_BENCH)("bench:graph", () => {
  it.each(FIXTURES.filter((d) => existsSync(d)))(
    "%s",
    (dir) => {
      expect(gc, "run with --expose-gc (npm run bench:graph)").toBeTypeOf("function");
      const commits = readLog(dir);
      let t = performance.now();
      const all = run(commits, commits.length);
      const wholeMs = performance.now() - t;
      t = performance.now();
      const pagedRun = run(commits, PAGE);
      const pagedMs = performance.now() - t;

      for (let i = 0; i < commits.length; i++) {
        expect(pagedRun.rows.rowAt(i), `row ${i}`).toEqual(all.rows.rowAt(i));
      }
      expect(pagedRun.state).toEqual(all.state);
      expect(checkGraph(commits, (i) => all.rows.rowAt(i))).toEqual([]);

      gc!();
      const m0 = process.memoryUsage();
      const kept = run(commits, PAGE);
      gc!();
      const m1 = process.memoryUsage();
      const heap = m1.heapUsed - m0.heapUsed;
      const buffers = m1.arrayBuffers - m0.arrayBuffers;
      const retained = kept.rows.bytes() + Math.max(0, heap);
      console.log(
        [
          `bench:graph ${dir}: ${commits.length} commits,`,
          `max lanes ${kept.state.width},`,
          `layout whole ${wholeMs.toFixed(1)} ms, pages of ${PAGE} ${pagedMs.toFixed(1)} ms,`,
          `GraphRows.bytes() ${kept.rows.bytes()} B,`,
          `heapUsed delta ${heap} B, arrayBuffers delta ${buffers} B,`,
          `retained ${retained} B (gate ${GATE_BYTES} B on history-50k)`,
        ].join(" "),
      );
      if (dir.endsWith("history-50k")) expect(retained).toBeLessThanOrEqual(GATE_BYTES);
    },
    120_000,
  );
});
