import type { CommitTab, TabsStore } from "../../app/tabs";

// The commit bar of a merge commit tab (docs/plans/completed/m5b-tabs.md, Design → Merge parent selector):
// mounted whatever the file, details or diff state, so the parent can always be changed back.
export default function CommitBar({ tab, tabs }: { tab: CommitTab; tabs: TabsStore }) {
  const parents = tab.commit.parents;
  if (parents.length < 2 || tab.range) return null;
  return (
    <div
      className="flex h-[34px] shrink-0 items-center justify-end border-b border-line bg-[#fafafb] px-4"
      data-testid="commit-bar"
    >
      <label className="flex items-center gap-1.5 text-[12px] text-mute">
        Compare with
        <select
          value={tab.parent}
          onChange={(e) => tabs.getState().setParent(Number(e.target.value))}
          aria-label="Compare with"
          className="h-[24px] rounded-md border border-line bg-white px-1.5 font-mono text-[12px] text-ink outline-none focus:border-acc"
        >
          {parents.map((p, i) => (
            <option key={p + i} value={i}>
              {`Parent ${i + 1} · ${p.slice(0, 7)}`}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
