// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { emptyLayout, layoutPage } from "../../graph/layout";
import { GraphRows } from "../../graph/rows";
import { commit } from "../../graph/synthetic";
import type { Commit } from "../../services/types";
import { GraphCell } from "./GraphCell";

afterEach(cleanup);

function rowsOf(commits: Commit[], lanes: (string | null)[] = []) {
  const rows = new GraphRows();
  rows.append(layoutPage(commits, { ...emptyLayout, lanes }).rows);
  return rows;
}

function draw(rows: GraphRows, index: number, lanes: number) {
  const { container } = render(<GraphCell rows={rows} index={index} lanes={lanes} />);
  return container.querySelector("svg")!;
}

describe("GraphCell", () => {
  it("a linear row has one color path and a filled node", () => {
    const svg = draw(rowsOf([commit("a", ["b"]), commit("b", ["c"])]), 1, 1);
    expect(svg.querySelectorAll("path")).toHaveLength(1);
    const node = svg.querySelector("[data-testid=node]")!;
    expect(node.getAttribute("fill")).toBe("#4f74d9");
    expect(svg.getAttribute("width")).toBe("28");
  });

  it("a merge row has a ring and a curve to the second lane", () => {
    const svg = draw(rowsOf([commit("m", ["a", "b"])]), 0, 2);
    const ring = svg.querySelector("[data-testid=merge-node]")!;
    expect(ring.getAttribute("fill")).toBe("#ffffff");
    expect(ring.getAttribute("stroke")).toBe("#4f74d9");
    const second = [...svg.querySelectorAll("path")].find(
      (p) => p.getAttribute("stroke") === "#9b5fd0",
    );
    expect(second?.getAttribute("d")).toBe("M10 14C10 21 24 21 24 28");
  });

  it("a row with 20 lanes has at most 6 paths, the cap width and the overflow ring for lane 18", () => {
    const lanes = Array.from({ length: 20 }, (_, i) => (i === 18 ? "x" : `l${i}`));
    const rows = rowsOf([commit("x", ["y"])], lanes);
    expect(rows.rowAt(0).col).toBe(18);
    const svg = draw(rows, 0, 12);
    expect(svg.querySelectorAll("path").length).toBeLessThanOrEqual(6);
    expect(svg.getAttribute("width")).toBe(String(14 + 14 * 12));
    const ring = svg.querySelector("[data-testid=lane-overflow]")!;
    expect(ring.querySelector("title")?.textContent).toBe("Lane 19 — show all lanes to see it");
    cleanup();
    const full = draw(rows, 0, 20);
    expect(full.querySelector("[data-testid=lane-overflow]")).toBeNull();
    expect(full.querySelector("[data-testid=node]")).not.toBeNull();
    expect(full.getAttribute("width")).toBe(String(14 + 14 * 20));
  });

  it("a boundary row has the dashed stub and its title", () => {
    const svg = draw(rowsOf([commit("a", [], true)]), 0, 1);
    const stub = svg.querySelector("[data-testid=boundary]")!;
    expect(stub.querySelector("title")?.textContent).toBe(
      "More history is not available (shallow clone)",
    );
    expect(stub.querySelector("path")?.getAttribute("stroke-dasharray")).toBe("2 3");
    expect(svg.innerHTML).not.toContain("style=");
  });

  it("a hidden lane at the cap is clipped before the overflow ring; all lanes draw it", () => {
    const lanes = Array.from({ length: 20 }, (_, i) => (i === 18 ? "x" : `l${i}`));
    const rows = rowsOf([commit("x", ["y"])], lanes);
    expect(rows.rowAt(0).through).toContain(12);
    const svg = draw(rows, 0, 12);
    const clip = svg.querySelector("[data-testid=lanes]")!;
    const clipWidth = Number(clip.getAttribute("width"));
    const ring = svg.querySelector("[data-testid=lane-overflow] circle")!;
    const ringLeft = Number(ring.getAttribute("cx")) - Number(ring.getAttribute("r"));
    expect(clipWidth).toBeLessThan(10 + 14 * 12 - 1);
    expect(clipWidth).toBeLessThan(ringLeft);
    expect(ring.closest("[data-testid=lanes]")).toBeNull();
    cleanup();
    const full = draw(rows, 0, 20);
    expect(Number(full.querySelector("[data-testid=lanes]")!.getAttribute("width"))).toBe(
      14 * 20 + 3,
    );
    expect(full.querySelector("[data-testid=lanes]")!.innerHTML).toContain("M178 0L178 28");
  });
});
