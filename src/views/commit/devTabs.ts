import { useEffect } from "react";
import type { DetailsStore } from "../../app/details";
import type { FileDiffStore } from "../../app/fileDiff";
import type { HistoryStore } from "../../app/history";
import type { TabsStore } from "../../app/tabs";
import { comparisonBase } from "../../services/compare";
import { NO_FOLDERS, visibleFileRows } from "../../services/fileTree";
import { devDiff } from "../../diff/devDiff";
import { devAutoScroll, devCloseTab, devLog } from "../../services/git";
import { frameGaps, sleep, until } from "./devTab";
import { fileDiffCalls } from "../../app/devStats";

const monacoCounts = () => {
  const m = devDiff.loaded;
  return (
    `models ${m?.monaco.editor.getModels().length ?? -1}, ` +
    `diff editors ${m?.monaco.editor.getDiffEditors().length ?? -1}`
  );
};

// The modified side's first visible line and scrollTop.
function place() {
  const m = devDiff.editor?.getModifiedEditor();
  if (!m) return "no editor";
  return `line ${m.getVisibleRanges()[0]?.startLineNumber ?? -1}, scrollTop ${m.getScrollTop()}`;
}

// Debug builds only (docs/plans/completed/m5b-tabs.md, Dev modes). GITVIEW_AUTOSCROLL=tabs:R1,R2,R3[:F][:L]
// opens the rows in commit tabs, selects file F in each and scrolls its diff so line L is the
// first visible line, then switches A → B → C → A → History → A and logs, per switch, the time to
// the restored view and the place before leaving and after coming back. `:close` then sends the "Close Tab" menu event from Rust three
// times and logs the tab count after each. tabs-max:R opens rows 0…R−1 and logs the tab count,
// the notice and Monaco's counts.
export function useDevTabs(
  store: HistoryStore,
  tabs: TabsStore,
  details: DetailsStore,
  fileDiff: FileDiffStore,
) {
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
      if (dev?.mode === "limit") {
        if (!(await until(alive, () => store.getState().count > dev.row))) return;
        await sleep(500);
        const commit = openRow(dev.row);
        if (!commit) return;
        if (!(await until(alive, () => details.getState().details?.oid === commit.oid))) return;
        const files = details.getState().details?.files ?? [];
        const file = visibleFileRows(files, NO_FOLDERS, "").filter((r) => r.type === "file")[
          dev.file
        ];
        if (!file || file.type !== "file") return;
        const gaps = frameGaps();
        const calls = fileDiffCalls.started;
        const start = performance.now();
        tabs.getState().selectFile(file.key);
        const key = `${commit.oid}\u0000${comparisonBase(commit.parents, 0) ?? ""}\u0000${file.key}`;
        const ok = await until(alive, () => {
          const f = fileDiff.getState();
          if (f.key !== key) return false;
          if (f.error || (f.diff && f.diff.state !== "text")) return true;
          return f.diff !== null && devDiff.key === key;
        });
        const f = fileDiff.getState();
        const at = (f.diff?.state === "text" ? devDiff.at : performance.now()) - start;
        await sleep(500);
        gaps.stop();
        devLog(
          `limit: ${file.file.path} state ${f.diff?.state ?? f.error?.code ?? "none"}` +
            `${ok ? "" : " (timeout)"} after ${at.toFixed(0)} ms; lines ` +
            `${f.diff?.old?.lines ?? "-"} / ${f.diff?.new?.lines ?? "-"}; longest frame ` +
            `${gaps.longest().toFixed(0)} ms; get_file_diff calls ${fileDiffCalls.started - calls}, ` +
            `last started at ${(fileDiffCalls.startedAt - start).toFixed(0)} ms, settled at ` +
            `${(fileDiffCalls.settledAt - start).toFixed(0)} ms`,
        );
        return;
      }
      if (dev?.mode === "parent") {
        if (!(await until(alive, () => store.getState().count > dev.row))) return;
        await sleep(500);
        const commit = openRow(dev.row);
        if (!commit) return;
        const shownFor = (base: string | null) => () => {
          const f = fileDiff.getState();
          if (!f.key?.startsWith(`${commit.oid}\u0000${base ?? ""}\u0000`)) return false;
          if (f.error || (f.diff && f.diff.state !== "text")) return true;
          return f.diff !== null && devDiff.key === f.key;
        };
        await until(alive, shownFor(commit.parents[0] ?? null));
        devLog(
          `parent 1 shown: ${commit.oid.slice(0, 7)}, file ${tabs.getState().tabs.get(commit.oid)?.fileKey}`,
        );
        if (dev.parent === null) return;
        await sleep(2000);
        const start = performance.now();
        tabs.getState().setParent(dev.parent);
        const ok = await until(alive, shownFor(commit.parents[dev.parent] ?? null), 10_000);
        const at =
          (fileDiff.getState().diff?.state === "text" ? devDiff.at : performance.now()) - start;
        await sleep(300);
        devLog(
          `parent ${dev.parent + 1} shown${ok ? "" : " (timeout)"} after ${at.toFixed(0)} ms, ` +
            `file ${tabs.getState().tabs.get(commit.oid)?.fileKey}`,
        );
        return;
      }
      if (!dev || (dev.mode !== "tabs" && dev.mode !== "tabs-max")) return;
      const rows = dev.mode === "tabs" ? dev.rows : [...Array(dev.count).keys()];
      const last = Math.max(...rows);
      if (!(await until(alive, () => store.getState().count > last))) return;
      await sleep(500);
      const diffShown = (key: string) => () => {
        const f = fileDiff.getState();
        if (f.key !== key) return false;
        if (f.error || (f.diff && f.diff.state !== "text")) return true;
        return f.diff !== null && devDiff.key === key;
      };
      const ids: string[] = [];
      const before = new Map<string, string>();
      const keys = new Map<string, string>();
      for (const row of rows) {
        if (!alive()) return;
        const commit = openRow(row);
        if (dev.mode !== "tabs" || !commit) {
          await sleep(100);
          continue;
        }
        ids.push(commit.oid);
        const base = comparisonBase(commit.parents, 0);
        if (!(await until(alive, () => details.getState().details?.oid === commit.oid))) return;
        const files = details.getState().details?.files ?? [];
        const file = visibleFileRows(files, NO_FOLDERS, "").filter((r) => r.type === "file")[
          dev.file
        ];
        if (!file) continue;
        tabs.getState().selectFile(file.key);
        const key = `${commit.oid}\u0000${base ?? ""}\u0000${file.key}`;
        keys.set(commit.oid, key);
        await until(alive, diffShown(key));
        await sleep(300);
        const m = devDiff.editor?.getModifiedEditor();
        m?.setScrollTop(m.getTopForLineNumber(dev.line));
        await sleep(300);
        devLog(`tabs: ${commit.oid.slice(0, 7)} ${file.key} at ${place()}`);
        before.set(commit.oid, place());
      }
      const s = tabs.getState();
      devLog(`tabs: ${s.order.length} open, notice ${JSON.stringify(s.notice)}; ${monacoCounts()}`);
      if (dev.mode === "tabs" && ids.length >= 3) {
        const sequence = [ids[0], ids[1], ids[2], ids[0], "history", ids[0]];
        let from = ids[2];
        for (const to of sequence) {
          if (!alive()) return;
          if (from !== "history") before.set(from, place());
          const start = performance.now();
          const view = to === "history" ? null : tabs.getState().tabs.get(to)?.view;
          const gaps = frameGaps();
          tabs.getState().activate(to);
          if (to === "history") {
            await sleep(500);
            devLog("tabs: switch to History");
          } else {
            const key = keys.get(to) ?? "";
            const done = view
              ? () => devDiff.restoredKey === key && devDiff.restoredAt > start
              : diffShown(key);
            const ok = from === "history" ? true : await until(alive, done, 10_000);
            const ms = (
              from === "history" ? 0 : (view ? devDiff.restoredAt : devDiff.at) - start
            ).toFixed(0);
            await sleep(300);
            gaps.stop();
            devLog(
              `tabs: switch to ${to.slice(0, 7)} (${ok ? "restored" : "not restored"} after ${ms} ms); ` +
                `before ${before.get(to) ?? "-"}; after ${place()}; ` +
                `file ${tabs.getState().tabs.get(to)?.fileKey}; longest frame ${gaps.longest().toFixed(0)} ms`,
            );
          }
          gaps.stop();
          from = to;
          await sleep(500);
        }
        devLog("tabs: switches done");
      }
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
