import { useEffect } from "react";
import type { DetailsStore } from "../../app/details";
import type { FileDiffStore } from "../../app/fileDiff";
import type { HistoryStore } from "../../app/history";
import { activeTab, type TabsStore } from "../../app/tabs";
import { devDiff } from "../../diff/devDiff";
import { visibleFileRows } from "../../services/fileTree";
import { devAutoScroll, devLog } from "../../services/git";

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Frame times from rAF timestamps.
export function frameGaps() {
  const times: number[] = [];
  let last = 0;
  let on = true;
  const tick = (t: number) => {
    if (last > 0) times.push(t - last);
    last = t;
    if (on) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  return {
    times,
    longest: () => Math.max(0, ...times),
    stop: () => {
      on = false;
    },
  };
}
const BACK_SCROLL = 20_000;

export async function until(alive: () => boolean, ok: () => boolean, limit = 30_000) {
  const end = performance.now() + limit;
  while (alive() && !ok() && performance.now() < end) await sleep(20);
  return alive() && ok();
}

// What the WebView shows of the editor: distinct line tops (all 0 when style attributes are
// blocked) and distinct token colors (one when the theme style element is blocked).
function layout(): string {
  const lines = [...document.querySelectorAll<HTMLElement>(".view-line")];
  const tops = new Set(lines.map((l) => l.style.top));
  const colors = new Set(
    [...document.querySelectorAll<HTMLElement>(".view-line span span")].map(
      (s) => getComputedStyle(s).color,
    ),
  );
  const host = document.querySelector<HTMLElement>("[data-testid=diff-editor]");
  const doc = document.documentElement;
  return (
    `${lines.length} lines, ${tops.size} tops, ${colors.size} token colors; host ` +
    `${host?.clientWidth}x${host?.clientHeight}, ` +
    `page ${doc.scrollWidth}x${doc.scrollHeight} in ${doc.clientWidth}x${doc.clientHeight}`
  );
}

// Debug builds only: GITVIEW_AUTOSCROLL=tab:N[:F] selects row N after the first page, opens it in
// the commit tab and selects file F (tree order), then logs when its diff shows. `:back` first
// scrolls the table, goes back to History 2 s after the open and logs the table's scrollTop
// before and after. `:close` closes the tab 3 s after and logs Monaco's models and workers.
export function useDevTab(
  store: HistoryStore,
  tabs: TabsStore,
  details: DetailsStore,
  fileDiff: FileDiffStore,
) {
  useEffect(() => {
    let stopped = false;
    const alive = () => !stopped;
    void devAutoScroll().then(async (dev) => {
      if (!dev || dev.mode !== "tab") return;
      if (!(await until(alive, () => store.getState().count > dev.row))) return;
      await sleep(500);
      store.getState().selectAt(dev.row);
      const commit = store.getState().selection?.commit;
      if (!commit || !alive()) return;
      const scroller = document.querySelector<HTMLElement>("[data-testid=commit-scroller]");
      if (dev.then === "back" && scroller) {
        await sleep(300);
        scroller.scrollTop = BACK_SCROLL;
        await sleep(300);
        devLog(`tab: history scrollTop before ${scroller.scrollTop}`);
      }
      const start = performance.now();
      const opening = frameGaps();
      tabs.getState().open(commit);
      const loaded = await until(alive, () => details.getState().details?.oid === commit.oid);
      if (!loaded) {
        devLog(`tab: details of ${commit.oid.slice(0, 7)} not shown`);
        return;
      }
      const tab = activeTab(tabs.getState());
      const files = details.getState().details?.files ?? [];
      const rows = visibleFileRows(files, tab?.collapsed ?? new Set(), tab?.filter ?? "");
      const file = rows.filter((r) => r.type === "file")[dev.file];
      const picked = performance.now();
      if (file) tabs.getState().selectFile(file.key);
      const path = file?.type === "file" ? file.file.path : "(none)";
      devLog(
        `tab shown: ${commit.oid.slice(0, 7)}, ${files.length} files, file ${dev.file} ${path} ` +
          `after ${(performance.now() - start).toFixed(0)} ms`,
      );
      let frames = 0;
      const count = () => {
        frames++;
        if (frames < 1000) requestAnimationFrame(count);
      };
      requestAnimationFrame(count);
      await sleep(1000);
      devLog(
        `tab: ${frames} frames in 1 s, ${document.visibilityState}, focus ${document.hasFocus()}`,
      );
      await until(
        alive,
        () => fileDiff.getState().diff !== null || !!fileDiff.getState().error,
        30_000,
      );
      const s = fileDiff.getState();
      if (s.diff?.state === "text") {
        await until(alive, () => devDiff.key === s.key, 30_000);
        opening.stop();
        devLog(
          `tab: first diff ${(devDiff.at - start).toFixed(0)} ms after the open; longest frame ` +
            `${opening.longest().toFixed(0)} ms`,
        );
        await sleep(300);
        if (dev.then === "step") {
          devDiff.step?.(1);
          devDiff.step?.(1);
          await sleep(500);
        }
        devLog(
          `diff shown: ${path}, ${devDiff.changes} changes after ${(devDiff.at - picked).toFixed(0)} ms; ` +
            layout(),
        );
      } else {
        devLog(`diff shown: ${path}, state ${s.diff?.state ?? s.error?.code ?? "none"}`);
      }
      if (dev.then === "back") {
        await sleep(2000);
        tabs.getState().activate("history");
        await sleep(300);
        devLog(`tab: history scrollTop after ${scroller?.scrollTop ?? -1}`);
      } else if (dev.then === "close") {
        await sleep(3000);
        tabs.getState().close();
        await sleep(500);
        const m = devDiff.loaded;
        devLog(
          `tab closed: models ${m?.monaco.editor.getModels().length ?? -1}, diff editors ` +
            `${m?.monaco.editor.getDiffEditors().length ?? -1}, workers ` +
            `${m ? m.workers.created - m.workers.terminated : -1}`,
        );
      }
    });
    return () => {
      stopped = true;
    };
  }, [store, tabs, details, fileDiff]);
}
