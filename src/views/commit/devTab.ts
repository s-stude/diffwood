import { useEffect } from "react";
import type { DetailsStore } from "../../app/details";
import type { HistoryStore } from "../../app/history";
import type { TabsStore } from "../../app/tabs";
import { visibleFileRows } from "../../services/fileTree";
import { devAutoScroll, devLog } from "../../services/git";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const BACK_SCROLL = 20_000;

async function until(alive: () => boolean, ok: () => boolean, limit = 30_000) {
  const end = performance.now() + limit;
  while (alive() && !ok() && performance.now() < end) await sleep(20);
  return alive() && ok();
}

// Debug builds only: GITVIEW_AUTOSCROLL=tab:N[:F] selects row N after the first page, opens it in
// the commit tab and selects file F (tree order); `:back` first scrolls the table, then goes back
// to History 2 s after the open and logs the table's scrollTop before and after.
export function useDevTab(store: HistoryStore, tabs: TabsStore, details: DetailsStore) {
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
      if (dev.back && scroller) {
        await sleep(300);
        scroller.scrollTop = BACK_SCROLL;
        await sleep(300);
        devLog(`tab: history scrollTop before ${scroller.scrollTop}`);
      }
      const start = performance.now();
      tabs.getState().open(commit);
      const loaded = await until(alive, () => details.getState().details?.oid === commit.oid);
      if (!loaded) {
        devLog(`tab: details of ${commit.oid.slice(0, 7)} not shown`);
        return;
      }
      const tab = tabs.getState().commit;
      const files = details.getState().details?.files ?? [];
      const rows = visibleFileRows(files, tab?.collapsed ?? new Set(), tab?.filter ?? "");
      const file = rows.filter((r) => r.type === "file")[dev.file];
      if (file) tabs.getState().selectFile(file.key);
      devLog(
        `tab shown: ${commit.oid.slice(0, 7)}, ${files.length} files, file ${dev.file} ` +
          `${file?.type === "file" ? file.file.path : "(none)"} after ${(performance.now() - start).toFixed(0)} ms`,
      );
      if (!dev.back) return;
      await sleep(2000);
      tabs.getState().activate("history");
      await sleep(300);
      devLog(`tab: history scrollTop after ${scroller?.scrollTop ?? -1}`);
    });
    return () => {
      stopped = true;
    };
  }, [store, tabs, details]);
}
