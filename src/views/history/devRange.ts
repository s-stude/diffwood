import { useEffect } from "react";
import type { DetailsStore } from "../../app/details";
import { selectedRange, type HistoryStore } from "../../app/history";
import type { TabsStore } from "../../app/tabs";
import { commitRange } from "../../services/range";
import { devAutoScroll, devLog } from "../../services/git";
import { until } from "../commit/devTab";

// Debug builds only: GITVIEW_AUTOSCROLL=range:A:B[:open] selects row A, then extends to row B as
// a ⇧-click does, logs the drawer's details or error, and with `:open` opens the range tab as
// Enter does (docs/plans/completed/multi-commit-diff.md, native check without input automation).
export function useDevRange(store: HistoryStore, tabs: TabsStore, drawer: DetailsStore | null) {
  useEffect(() => {
    let stopped = false;
    const alive = () => !stopped;
    void devAutoScroll().then(async (dev) => {
      if (dev?.mode !== "range" || !alive()) return;
      const need = Math.max(dev.from, dev.to) + 1;
      if (!(await until(alive, () => store.getState().count >= need))) return;
      store.getState().selectAt(dev.from);
      store.getState().extendAt(dev.to);
      const r = selectedRange(store.getState());
      if (!r) return devLog(`range: rows ${dev.from}-${dev.to} give no range`);
      const settled = () => {
        const d = drawer?.getState();
        return !!d && !d.loading && (d.details !== null || d.error !== null);
      };
      await until(alive, settled, 10_000);
      const d = drawer?.getState();
      devLog(
        `range: ${r.commits.length} commits ${r.oldest.oid.slice(0, 7)}..${r.newest.oid.slice(0, 7)}; ` +
          (d?.error
            ? `error ${d.error.code}: ${d.error.message}`
            : `files ${d?.details?.files.map((f) => f.path).join(", ") ?? "none"}`),
      );
      if (!dev.open) return;
      tabs
        .getState()
        .open(r.newest, { range: { ...commitRange(r.commits), oldestCommit: r.oldest } });
      devLog(`range: tab ${tabs.getState().active}`);
    });
    return () => {
      stopped = true;
    };
  }, [store, tabs, drawer]);
}
