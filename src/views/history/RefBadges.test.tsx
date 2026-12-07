// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import type { Label } from "../../services/refsAt";
import { RefBadges } from "./RefBadges";

afterEach(cleanup);

const long = (i: number): Label => ({
  kind: "local",
  name: `feature/a-very-long-branch-name-number-${i}`,
  full: `refs/heads/feature/a-very-long-branch-name-number-${i}`,
});

describe("RefBadges", () => {
  it("counts every label that is not shown and keeps all names in the title", () => {
    const labels = [long(1), long(2), long(3), long(4)];
    const { container } = render(<RefBadges labels={labels} max={2} />);
    expect(container.querySelectorAll("[data-kind]")).toHaveLength(2);
    expect(container.textContent).toContain("+2");
    expect(container.firstElementChild?.getAttribute("title")).toBe(
      labels.map((l) => l.name).join(", "),
    );
  });

  it("labels can shrink with an ellipsis; the count cannot", () => {
    const { container } = render(
      <RefBadges labels={[long(1), long(2), long(3), long(4)]} max={3} />,
    );
    const badges = [...container.querySelectorAll("[data-kind]")];
    expect(badges[0].className).toContain("shrink-0");
    expect(badges[0].className).toContain("max-w-[50%]");
    for (const badge of badges) {
      if (badge === badges[0]) continue;
      expect(badge.className).toMatch(/(^| )shrink( |$)/);
      expect(badge.className).not.toContain("shrink-0");
      expect(badge.querySelector(".truncate")?.className).toContain("min-w-0");
    }
    const count = [...container.querySelectorAll("span")].find((e) => e.textContent === "+1")!;
    expect(count.className).toContain("shrink-0");
  });

  it("the count is outside the clipped label group, so label minimums cannot hide it", () => {
    const labels = Array.from({ length: 1000 }, (_, i) => long(i));
    const { getByTestId } = render(<RefBadges labels={labels} max={2} />);
    const group = getByTestId("ref-labels");
    const count = getByTestId("ref-count");
    expect(count.textContent).toBe("+998");
    expect(group.contains(count)).toBe(false);
    expect(group.className).toContain("min-w-0");
    expect(group.className).toContain("overflow-hidden");
    expect(count.className).toContain("shrink-0");
  });
});
