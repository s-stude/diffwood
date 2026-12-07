import { useEffect } from "react";
import type { DetailsStore } from "../../app/details";
import { detailsCalls } from "../../app/devStats";
import type { HistoryStore } from "../../app/history";
import { devAutoScroll, devLog } from "../../services/git";

const STEP_MS = 33;
const IDLE_FRAMES = 120;
const DETAILS_ROWS = 10;

const pct = (xs: number[], p: number) =>
  [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(xs.length * p))] ?? 0;
const stats = (xs: number[]) =>
  `p50 ${pct(xs, 0.5).toFixed(1)} ms, p95 ${pct(xs, 0.95).toFixed(1)} ms, ` +
  `max ${Math.max(0, ...xs).toFixed(1)} ms; ${xs.filter((t) => t > 25).length} of ${xs.length} frames over 25 ms`;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Frame times from rAF timestamps (callback jitter inside one frame does not count).
function frames() {
  const times: number[] = [];
  const at: number[] = [];
  let last = 0;
  let on = true;
  const tick = (t: number) => {
    if (last > 0) {
      times.push(t - last);
      at.push(t);
    }
    last = t;
    if (on) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  return {
    times,
    // The long frames as "<ms since start>:<length>".
    long: (start: number) =>
      times
        .map((t, i) => [t, at[i] - start] as const)
        .filter(([t]) => t > 25)
        .map(([t, a]) => `${a.toFixed(0)}:${t.toFixed(0)}`)
        .join(" "),
    stop: () => {
      on = false;
    },
  };
}

async function firstPage(store: HistoryStore, alive: () => boolean) {
  while (alive() && store.getState().count === 0) await sleep(50);
  await sleep(500);
}

// Debug builds only: GITVIEW_AUTOSCROLL=step[:N] moves the selection N times at 33 ms (a held
// arrow key) and logs frame times against an idle reference and the details calls;
// GITVIEW_AUTOSCROLL=details selects each of the first 10 commits and logs the time until its
// file rows show and the longest frame gap meanwhile.
export function useDevSteps(store: HistoryStore, details: DetailsStore | null) {
  useEffect(() => {
    if (!details) return;
    let stopped = false;
    const alive = () => !stopped;
    void devAutoScroll().then(async (dev) => {
      if (!dev || (dev.mode !== "step" && dev.mode !== "details")) return;
      await firstPage(store, alive);
      if (!alive()) return;
      const idle = frames();
      while (alive() && idle.times.length < IDLE_FRAMES) await sleep(50);
      idle.stop();
      if (dev.mode === "step") {
        // `step` opens the drawer first and times that alone (it changes the table's columns
        // once); `step-closed` starts the moves with the drawer closed, as a user does.
        if (dev.open) {
          const opening = frames();
          const openAt = performance.now();
          store.getState().selectAt(0);
          await sleep(1000);
          opening.stop();
          devLog(
            `step: drawer open: longest frame ${Math.max(0, ...opening.times).toFixed(1)} ms; ` +
              `long frames ${opening.long(openAt)}`,
          );
        }
        const before = { ...detailsCalls };
        const run = frames();
        const start = performance.now();
        const stepAt: number[] = [];
        for (let i = 0; i < dev.steps && alive(); i++) {
          stepAt.push(performance.now() - start);
          store.getState().move(1);
          await sleep(STEP_MS);
        }
        const atLast = { ...detailsCalls };
        await sleep(1000);
        run.stop();
        const sel = store.getState().selection;
        const d = details.getState();
        devLog(
          `steps: ${dev.steps} steps at ${STEP_MS} ms; selection row ${sel?.index} ${sel?.commit.oid.slice(0, 7)}; ` +
            `drawer details ${d.details?.oid === sel?.commit.oid ? "match" : "missing"} ` +
            `(${d.details?.totalFiles ?? "-"} files); calls during steps: started ${atLast.started - before.started}, ` +
            `finished ${atLast.finished - before.finished}, cancelled ${atLast.cancelled - before.cancelled}; ` +
            `after the last step: started ${detailsCalls.started - atLast.started}, ` +
            `finished ${detailsCalls.finished - atLast.finished}, cancelled ${detailsCalls.cancelled - atLast.cancelled}, ` +
            `failed ${detailsCalls.failed - before.failed}; frames ${stats(run.times)}; idle ${stats(idle.times)}; ` +
            `long frames (ms since start:length) ${run.long(start)}; last step at ${stepAt[stepAt.length - 1]?.toFixed(0)} ms`,
        );
        return;
      }
      const rows = Math.min(DETAILS_ROWS, store.getState().count);
      for (let i = 0; i < rows && alive(); i++) {
        store.getState().selectAt(i);
        const oid = store.getState().selection?.commit.oid;
        const run = frames();
        const t0 = performance.now();
        let shown = 0;
        while (alive() && performance.now() - t0 < 30_000) {
          const d = details.getState();
          if (d.error) break;
          const done = d.details?.oid === oid;
          const rowsShown = document.querySelector("[data-testid=file-tree] [role=treeitem]");
          const empty = done && (d.details?.files.length === 0 || d.details?.boundary);
          if (done && (rowsShown || empty)) {
            shown = performance.now() - t0;
            break;
          }
          await new Promise((r) => requestAnimationFrame(r));
        }
        await sleep(300);
        run.stop();
        const d = details.getState().details;
        devLog(
          `details: row ${i} ${oid?.slice(0, 7)} "${store.getState().selection?.commit.subject}": ` +
            `${d?.totalFiles ?? "-"} files shown after ${shown.toFixed(0)} ms; ` +
            `longest frame gap ${Math.max(0, ...run.times).toFixed(1)} ms; idle ${stats(idle.times)}`,
        );
        await sleep(700);
      }
      devLog(`details: done; calls ${JSON.stringify(detailsCalls)}`);
    });
    return () => {
      stopped = true;
    };
  }, [store, details]);
}
