import { useState } from "react";
import type { DetailsStore } from "../../app/details";
import type { HistoryStore } from "../../app/history";
import type { Commit } from "../../services/types";
import CommitDrawer from "./CommitDrawer";
import RangeDrawer from "./RangeDrawer";
import type { useRange } from "./useDrawerDetails";

type Props = {
  store: HistoryStore;
  details: DetailsStore;
  width: number;
  range: ReturnType<typeof useRange>;
  onOpen: (commit: Commit, fileKey?: string) => void;
  onOpenRange: (fileKey?: string) => void;
};

// The open drawer: one commit or a range. It is mounted while the drawer is open, so the files
// filter stays across single ↔ range changes and goes with the drawer
// (docs/plans/completed/backlog-cleanup.md, Design → Drawer filter; Codex msg-014).
export default function HistoryDrawer({
  store,
  details,
  width,
  range,
  onOpen,
  onOpenRange,
}: Props) {
  const [filter, setFilter] = useState("");
  return range ? (
    <RangeDrawer
      store={store}
      details={details}
      width={width}
      range={range.range}
      commitRange={range.cr}
      base={range.base}
      onOpen={onOpenRange}
      filter={filter}
      onFilter={setFilter}
    />
  ) : (
    <CommitDrawer
      store={store}
      details={details}
      width={width}
      onOpen={onOpen}
      filter={filter}
      onFilter={setFilter}
    />
  );
}
