import { useEffect, useRef, type RefObject } from "react";
import { devAutoScroll, devLog } from "../../services/git";

// Debug builds only (GITVIEW_AUTOSCROLL=1): scrolls the table to the end on every frame until
// the history is done, then logs the time to the first page, the gaps between pages and the
// longest frame gap (a freeze shows as a long gap).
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
    void devAutoScroll().then((on) => {
      if (!on || stopped) return;
      const s = state.current;
      s.on = true;
      let last = performance.now();
      let maxFrame = 0;
      let lastCount = 0;
      let lastChange = 0;
      let firstPage = 0;
      const gaps: number[] = [];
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
