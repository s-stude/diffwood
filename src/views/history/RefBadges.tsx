import { memo } from "react";
import { Tag } from "lucide-react";
import type { Label } from "../../services/refsAt";

const STYLE: Record<Label["kind"], string> = {
  "head-branch": "border-[#b9cdf3] bg-[#e8f0fd] font-medium text-[#1f4fb0]",
  head: "border-[#b9cdf3] bg-[#e8f0fd] font-medium text-[#1f4fb0]",
  local: "border-[#cfdcf5] bg-white text-[#2d55a8]",
  remote: "border-line bg-[#f3f4f6] text-mute",
  tag: "border-[#ecd9a8] bg-[#fdf6e3] text-[#8a6212]",
};

// The first label (the checked-out branch or HEAD when present) keeps its width up to half the
// cell; the others shrink.
function Badge({ label, first }: { label: Label; first: boolean }) {
  return (
    <span
      className={`inline-flex h-[18px] min-w-[24px] ${first ? "max-w-[50%] shrink-0" : "max-w-[120px] shrink"} items-center gap-1 overflow-hidden rounded border px-1.5 text-[11px] ${STYLE[label.kind]}`}
      data-kind={label.kind}
    >
      {label.kind === "head-branch" ? (
        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#22a05a]" data-testid="head-dot" />
      ) : null}
      {label.kind === "tag" ? <Tag size={10} className="shrink-0" /> : null}
      <span className="min-w-0 truncate">{label.name}</span>
    </span>
  );
}

// Labels shrink with an ellipsis inside their own clipped group; "+N" sits outside that group,
// so the labels' minimum widths can never push it out of the cell. It counts every label not shown.
function RefBadgesImpl({ labels, max }: { labels: readonly Label[]; max: number }) {
  const shown = labels.slice(0, max);
  const rest = labels.length - shown.length;
  return (
    <div
      className="flex min-w-0 items-center gap-1 overflow-hidden"
      title={labels.map((l) => l.name).join(", ")}
    >
      <div
        className="flex min-w-0 flex-1 items-center gap-1 overflow-hidden"
        data-testid="ref-labels"
      >
        {shown.map((l, i) => (
          <Badge key={l.full} label={l} first={i === 0} />
        ))}
      </div>
      {rest > 0 ? (
        <span className="shrink-0 text-[11px] text-mute" data-testid="ref-count">
          +{rest}
        </span>
      ) : null}
    </div>
  );
}

export const RefBadges = memo(RefBadgesImpl);
