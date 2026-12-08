import { useEffect } from "react";
import type { DetailsStore } from "../../app/details";
import { fileDiffCalls } from "../../app/devStats";
import type { FileDiffStore } from "../../app/fileDiff";
import type { HistoryStore } from "../../app/history";
import type { TabsStore } from "../../app/tabs";
import { devDiff } from "../../diff/devDiff";
import { NO_FOLDERS, visibleFileRows } from "../../services/fileTree";
import { devAutoScroll, devLog } from "../../services/git";
import { frameGaps, sleep, until } from "./devTab";

const STEP_MS = 33;
const IDLE_FRAMES = 120;

const pct = (xs: number[], p: number) =>
  [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(xs.length * p))] ?? 0;
const stats = (xs: number[]) =>
  `p50 ${pct(xs, 0.5).toFixed(1)} ms, p95 ${pct(xs, 0.95).toFixed(1)} ms, ` +
  `max ${Math.max(0, ...xs).toFixed(1)} ms (${xs.length} frames)`;

// Debug builds only (docs/plans/m5a-diff.md, Measurements): GITVIEW_AUTOSCROLL=diffs:N[:K]
// opens row N in the commit tab and moves the file selection K times (100) at 33 ms over the
// files in tree order, then logs the get_file_diff calls, the frame times against an idle
// reference, and Monaco's models, editors and workers after the mode closes the tab.
// `diffs:N:K:slow` loads K files one after the other, each shown before the next, and logs
// "memory sample" lines after 10 and after K loads (5 s wait each) for an RSS sample.
export function useDevDiffs(
  store: HistoryStore,
  tabs: TabsStore,
  details: DetailsStore,
  fileDiff: FileDiffStore,
) {
  useEffect(() => {
    let stopped = false;
    const alive = () => !stopped;
    const shown = () => {
      const s = fileDiff.getState();
      if (s.error || (s.diff && s.diff.state !== "text")) return s.diff !== null || !!s.error;
      return s.diff !== null && devDiff.key === s.key;
    };
    void devAutoScroll().then(async (dev) => {
      if (!dev || dev.mode !== "diffs") return;
      if (!(await until(alive, () => store.getState().count > dev.row))) return;
      await sleep(500);
      store.getState().selectAt(dev.row);
      const commit = store.getState().selection?.commit;
      if (!commit) return;
      tabs.getState().open(commit);
      if (!(await until(alive, () => details.getState().details?.oid === commit.oid))) return;
      const files = details.getState().details?.files ?? [];
      const keys = visibleFileRows(files, NO_FOLDERS, "").flatMap((r) =>
        r.type === "file" ? [r.key] : [],
      );
      tabs.getState().selectFile(keys[0]);
      await until(alive, shown, 60_000);
      if (dev.slow) {
        for (let i = 1; i <= dev.moves && alive(); i++) {
          tabs.getState().selectFile(keys[i % keys.length]);
          await until(alive, shown, 60_000);
          if (i === 10 || (i % 50 === 0 && i < dev.moves)) {
            await sleep(5000);
            devLog(`diffs: memory sample after ${i} loads`);
            await sleep(10_000);
          }
        }
        await sleep(5000);
        devLog(`diffs: memory sample after ${dev.moves} loads`);
        await sleep(10_000);
      } else {
        const idle = frameGaps();
        await until(alive, () => idle.times.length >= IDLE_FRAMES, 60_000);
        idle.stop();
        const before = { ...fileDiffCalls };
        const moving = frameGaps();
        const start = performance.now();
        for (let i = 1; i <= dev.moves && alive(); i++) {
          tabs.getState().selectFile(keys[i % keys.length]);
          await sleep(STEP_MS);
        }
        moving.stop();
        const during = fileDiffCalls.started - before.started;
        await until(alive, shown, 60_000);
        await sleep(1000);
        devLog(
          `diffs: ${dev.moves} moves in ${(performance.now() - start).toFixed(0)} ms; ` +
            `get_file_diff started ${during} during the moves, ${fileDiffCalls.started - before.started - during} after; ` +
            `finished ${fileDiffCalls.finished - before.finished}, cancelled ${fileDiffCalls.cancelled - before.cancelled}, ` +
            `failed ${fileDiffCalls.failed - before.failed}; frames idle ${stats(idle.times)}; moving ${stats(moving.times)}`,
        );
      }
      tabs.getState().close();
      await sleep(500);
      const m = devDiff.loaded;
      devLog(
        `diffs done: models ${m?.monaco.editor.getModels().length ?? -1}, diff editors ` +
          `${m?.monaco.editor.getDiffEditors().length ?? -1}, workers ` +
          `${m ? m.workers.created - m.workers.terminated : -1}`,
      );
    });
    return () => {
      stopped = true;
    };
  }, [store, tabs, details, fileDiff]);
}
