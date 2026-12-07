import { useEffect, useRef, type RefObject } from "react";
import { devAutoScroll, devLog } from "../../services/git";

const SWEEP_ROWS_PER_FRAME = 30;
const ROW = 28;

// Debug builds only (GITVIEW_AUTOSCROLL=1): scrolls the table to the end on every frame until
// the history is done, then logs the time to the first page, the gaps between pages and the
// longest frame gap (a freeze shows as a long gap). GITVIEW_AUTOSCROLL=sweep then scrolls the
// whole list from the top to the bottom, 30 rows per frame, and logs the frame times.
export function useDevAutoScroll(
  scroller: RefObject<HTMLDivElement | null>,
  count: number,
  done: boolean,
) {
  const state = useRef({ on: false, count: 0, done: false });
  useEffect(() => {
    state.current.count = count;
    state.current.done = done;
  }, [count, done]);

  useEffect(() => {
    let frame = 0;
    let stopped = false;
    void devAutoScroll().then((dev) => {
      const mode = dev?.mode;
      if ((mode !== "end" && mode !== "sweep") || stopped) return;
      const s = state.current;
      s.on = true;
      let last = performance.now();
      let maxFrame = 0;
      let lastCount = 0;
      let lastChange = 0;
      let firstPage = 0;
      const gaps: number[] = [];
      const sweep: number[] = [];
      const idle: number[] = [];
      const stats = (xs: number[]) =>
        `p50 ${pct(xs, 0.5).toFixed(1)} ms, p95 ${pct(xs, 0.95).toFixed(1)} ms, ` +
        `max ${Math.max(...xs).toFixed(1)} ms; ${xs.filter((t) => t > 25).length} frames over 25 ms`;
      const pct = (xs: number[], p: number) =>
        [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(xs.length * p))];
      // The rAF timestamp is the frame time, so callback jitter inside one frame does not count.
      const sweepTick = (now: number) => {
        sweep.push(now - last);
        last = now;
        const el = scroller.current;
        if (!el) return;
        const end = el.scrollHeight - el.clientHeight;
        if (el.scrollTop >= end) {
          devLog(
            `sweep: ${s.count} rows, ${sweep.length} frames at ${SWEEP_ROWS_PER_FRAME} rows; ` +
              `frame ${stats(sweep)}; idle before: ${idle.length} frames, ${stats(idle)}`,
          );
          return;
        }
        el.scrollTop = Math.min(end, el.scrollTop + SWEEP_ROWS_PER_FRAME * ROW);
        if (!stopped) frame = requestAnimationFrame(sweepTick);
      };
      const tick = () => {
        const now = performance.now();
        maxFrame = Math.max(maxFrame, now - last);
        last = now;
        if (s.count !== lastCount) {
          if (lastCount === 0) firstPage = now;
          else gaps.push(now - lastChange);
          lastCount = s.count;
          lastChange = now;
        }
        const el = scroller.current;
        if (el) el.scrollTop = el.scrollHeight;
        if (s.done && s.count > 0) {
          const avg = gaps.length ? gaps.reduce((a, b) => a + b, 0) / gaps.length : 0;
          devLog(
            `autoscroll: ${s.count} commits; first page at ${firstPage.toFixed(0)} ms after page load; ` +
              `end after ${(now - firstPage).toFixed(0)} ms more; ${gaps.length} page gaps, ` +
              `avg ${avg.toFixed(1)} ms, max ${Math.max(0, ...gaps).toFixed(1)} ms; ` +
              `longest frame gap ${maxFrame.toFixed(1)} ms`,
          );
          if (mode === "sweep" && el && !stopped) {
            el.scrollTop = 0;
            // Idle frames at the top first: the frame clock without any work, for comparison.
            const idleTick = (t: number) => {
              if (last > 0) idle.push(t - last);
              last = t;
              if (stopped) return;
              frame = requestAnimationFrame(idle.length < 120 ? idleTick : sweepTick);
            };
            last = 0;
            frame = requestAnimationFrame(() => {
              frame = requestAnimationFrame(idleTick);
            });
          }
          return;
        }
        if (!stopped) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    });
    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
    };
  }, [scroller]);
}
