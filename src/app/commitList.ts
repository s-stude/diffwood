// The commits of one history session, kept by page (no copy of the whole list per page), with
// the graph rows laid out page by page in the same order (docs/plans/completed/m3-graph.md, History store).

import { emptyLayout, layoutPage, type LayoutState } from "../graph/layout";
import { GraphRows } from "../graph/rows";
import type { Commit } from "../services/types";

export class CommitList {
  private pages: (readonly Commit[])[] = [];
  private starts: number[] = [];
  private total = 0;
  readonly rows = new GraphRows();
  private layout: LayoutState = emptyLayout;
  private sawBoundary = false;

  static of(commits: readonly Commit[]): CommitList {
    const list = new CommitList();
    list.append(commits);
    return list;
  }

  get count(): number {
    return this.total;
  }

  get state(): LayoutState {
    return this.layout;
  }

  get shallow(): boolean {
    return this.sawBoundary;
  }

  append(commits: readonly Commit[]) {
    if (commits.length === 0) return;
    const page = layoutPage(commits, this.layout);
    this.rows.append(page.rows);
    this.layout = page.state;
    this.starts.push(this.total);
    this.pages.push(commits);
    this.total += commits.length;
    if (commits.some((c) => c.boundary)) this.sawBoundary = true;
  }

  commitAt(i: number): Commit | undefined {
    if (!(i >= 0 && i < this.total)) return undefined;
    let lo = 0;
    let hi = this.starts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (this.starts[mid] <= i) lo = mid;
      else hi = mid - 1;
    }
    return this.pages[lo][i - this.starts[lo]];
  }

  // The row of `oid` in the loaded pages: `hint` first, then a linear scan (no OID map, to keep
  // memory flat; ~1 ms at 51 000 rows).
  indexOf(oid: string, hint = -1): number {
    if (this.commitAt(hint)?.oid === oid) return hint;
    for (let p = 0; p < this.pages.length; p++) {
      const i = this.pages[p].findIndex((c) => c.oid === oid);
      if (i >= 0) return this.starts[p] + i;
    }
    return -1;
  }

  toArray(): Commit[] {
    return this.pages.flat();
  }
}

export const emptyList = (): CommitList => new CommitList();
