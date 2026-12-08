import { useEffect } from "react";
import type { DetailsStore } from "../../app/details";
import { fileDiffCalls } from "../../app/devStats";
import { diffKey, type FileDiffStore } from "../../app/fileDiff";
import type { HistoryStore } from "../../app/history";
import type { TabsStore } from "../../app/tabs";
import { devDiff } from "../../diff/devDiff";
import { comparisonBase } from "../../services/compare";
import { NO_FOLDERS, visibleFileRows } from "../../services/fileTree";
import { devAutoScroll, devLog } from "../../services/git";
import { frameGaps, sleep, until } from "./devTab";

const STEP_MS = 33;
const IDLE_FRAMES = 120;
const PAUSE_MS = 120_000;

const pct = (xs: number[], p: number) =>
  [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(xs.length * p))] ?? 0;
const stats = (xs: number[]) =>
  `p50 ${pct(xs, 0.5).toFixed(1)} ms, p95 ${pct(xs, 0.95).toFixed(1)} ms, ` +
  `max ${Math.max(0, ...xs).toFixed(1)} ms (${xs.length} frames)`;

// Debug builds only (docs/plans/completed/m5a-diff.md, Measurements): GITVIEW_AUTOSCROLL=diffs:N[:K]
// opens row N in the commit tab and moves the file selection K times (100) at 33 ms over the
// files in tree order, then logs the get_file_diff calls, the frame times against an idle
// reference, and Monaco's models, editors and workers after the mode closes the tab.
// `diffs:N:K:slow` loads K files one after the other, each shown before the next, and logs
// "memory sample" lines after 10 and after K loads (5 s wait each) for an RSS sample.
// `:pause` (M5b heap check) loads files 1…10, shows file 0 and pauses ("paused at 10"), loads
// files 11…K, shows file 0 and pauses ("paused at K"), then closes the tab and pauses again
// ("paused after close"), so the first two heap samples see the same live state.
export function useDevDiffs(
  store: HistoryStore,
  tabs: TabsStore,
  details: DetailsStore,
  fileDiff: FileDiffStore,
) {
  useEffect(() => {
    let stopped = false;
    const alive = () => !stopped;
    // The diff of this file is done: the store holds its key and a result, and Monaco finished
    // that pair (a text diff). The store key changes only after React's effect, so the wait
    // compares with the key the selection will make (batch 2 review).
    const shown = (key: string) => () => {
      const s = fileDiff.getState();
      if (s.key !== key) return false;
      if (s.error || (s.diff && s.diff.state !== "text")) return true;
      return s.diff !== null && devDiff.key === key;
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
      const base = comparisonBase(commit.parents, 0);
      const load = async (fileKey: string) => {
        tabs.getState().selectFile(fileKey);
        return until(alive, shown(diffKey(commit.oid, base, fileKey)), 60_000);
      };
      if (!(await load(keys[0]))) {
        devLog("diffs: the first file did not load; stopped");
        return;
      }
      if (dev.pause) {
        const pause = async (what: string) => {
          await sleep(2000);
          devLog(`diffs: paused ${what}`);
          await sleep(PAUSE_MS);
        };
        for (let i = 1; i <= dev.moves && alive(); i++) {
          if (!(await load(keys[i % keys.length]))) {
            devLog(`diffs: file ${i} did not load in 60 s; stopped`);
            return;
          }
          if (i === 10 || i === dev.moves) {
            if (!(await load(keys[0]))) {
              devLog("diffs: file 0 did not load again; stopped");
              return;
            }
            await pause(`at ${i}`);
          }
        }
        tabs.getState().close();
        await sleep(5000);
        await pause("after close");
        const m = devDiff.loaded;
        devLog(
          `diffs done: models ${m?.monaco.editor.getModels().length ?? -1}, diff editors ` +
            `${m?.monaco.editor.getDiffEditors().length ?? -1}, workers ` +
            `${m ? m.workers.created - m.workers.terminated : -1}`,
        );
        return;
      }
      if (dev.slow) {
        let loads = 0;
        for (let i = 1; i <= dev.moves && alive(); i++) {
          if (!(await load(keys[i % keys.length]))) {
            devLog(`diffs: file ${i} did not load in 60 s; stopped after ${loads} loads`);
            return;
          }
          loads++;
          if (loads === 10 || (loads % 50 === 0 && loads < dev.moves)) {
            await sleep(5000);
            devLog(`diffs: memory sample after ${loads} loads`);
            await sleep(10_000);
          }
        }
        await sleep(5000);
        devLog(`diffs: memory sample after ${loads} loads`);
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
        const last = keys[dev.moves % keys.length];
        if (!(await until(alive, shown(diffKey(commit.oid, base, last)), 60_000))) {
          devLog("diffs: the last file did not load in 60 s; stopped");
          return;
        }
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
