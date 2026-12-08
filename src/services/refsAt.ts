// Ref labels per commit for the Refs column (docs/plans/completed/m3-graph.md, Design → Refs column).

import type { Head, Ref } from "./types";

export type LabelKind = "head-branch" | "local" | "remote" | "tag" | "head";

export type Label = { kind: LabelKind; name: string; full: string };

const ORDER: Record<LabelKind, number> = { "head-branch": 0, head: 1, local: 2, remote: 3, tag: 4 };

export function refsAt(refs: readonly Ref[], head: Head): Map<string, Label[]> {
  const byOid = new Map<string, Label[]>();
  const add = (oid: string, label: Label) => {
    const list = byOid.get(oid);
    if (list) list.push(label);
    else byOid.set(oid, [label]);
  };
  const headBranch = head.kind === "branch" ? `refs/heads/${head.name}` : null;
  for (const r of refs) {
    if (r.target === null) continue;
    const kind: LabelKind = r.full === headBranch ? "head-branch" : r.kind;
    add(r.target, { kind, name: r.name, full: r.full });
  }
  if (head.kind === "detached") add(head.oid, { kind: "head", name: "HEAD", full: "HEAD" });
  for (const list of byOid.values()) {
    list.sort((a, b) => ORDER[a.kind] - ORDER[b.kind] || a.name.localeCompare(b.name));
  }
  return byOid;
}
