import { useEffect } from "react";
import type { HistoryStore } from "../../app/history";
import type { TabsStore } from "../../app/tabs";
import { devDiff } from "../../diff/devDiff";
import { devAutoScroll, devCloseTab, devLog } from "../../services/git";
import { sleep, until } from "./devTab";

const monacoCounts = () => {
  const m = devDiff.loaded;
  return (
    `models ${m?.monaco.editor.getModels().length ?? -1}, ` +
    `diff editors ${m?.monaco.editor.getDiffEditors().length ?? -1}`
  );
};

// Debug builds only (docs/plans/m5b-tabs.md, Dev modes). GITVIEW_AUTOSCROLL=tabs:R1,R2,R3[:F][:L]
// opens the rows in commit tabs; `:close` then sends the "Close Tab" menu event from Rust three
// times and logs the tab count after each. tabs-max:R opens rows 0…R−1 and logs the tab count,
// the notice and Monaco's counts.
export function useDevTabs(store: HistoryStore, tabs: TabsStore) {
  useEffect(() => {
    let stopped = false;
    const alive = () => !stopped;
    const openRow = (row: number) => {
      store.getState().selectAt(row);
      const commit = store.getState().selection?.commit;
      if (commit) tabs.getState().open(commit);
      return commit;
    };
    void devAutoScroll().then(async (dev) => {
      if (!dev || (dev.mode !== "tabs" && dev.mode !== "tabs-max")) return;
      const rows = dev.mode === "tabs" ? dev.rows : [...Array(dev.count).keys()];
      const last = Math.max(...rows);
      if (!(await until(alive, () => store.getState().count > last))) return;
      await sleep(500);
      for (const row of rows) {
        if (!alive()) return;
        openRow(row);
        await sleep(dev.mode === "tabs" ? 1000 : 100);
      }
      const s = tabs.getState();
      devLog(`tabs: ${s.order.length} open, notice ${JSON.stringify(s.notice)}; ${monacoCounts()}`);
      if (dev.mode !== "tabs" || !dev.close) return;
      for (let i = 0; i < 3; i++) {
        await sleep(1000);
        if (!alive()) return;
        await devCloseTab();
        await sleep(300);
        devLog(`tabs: close-tab event ${i + 1}, ${tabs.getState().order.length} open`);
      }
      await sleep(500);
      devLog(`tabs closed: ${monacoCounts()}`);
    });
    return () => {
      stopped = true;
    };
  }, [store, tabs]);
}
