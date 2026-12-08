// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import RepositorySelector from "./RepositorySelector";

afterEach(cleanup);

function setup() {
  const props = {
    current: { root: "/r/a", label: "~/a" },
    recent: [
      { root: "/r/a", label: "~/a" },
      { root: "/r/b", label: "~/b" },
    ],
    onOpenAnother: vi.fn(),
    onOpenRecent: vi.fn(),
    onClearRecent: vi.fn(),
  };
  render(<RepositorySelector {...props} />);
  const toggle = () => fireEvent.click(screen.getByRole("button", { name: /~\/a/ }));
  return { props, toggle };
}

describe("RepositorySelector", () => {
  it("is closed until clicked", () => {
    const { toggle } = setup();
    expect(screen.queryByRole("menu")).toBeNull();
    toggle();
    expect(screen.getByRole("menu")).toBeTruthy();
  });

  it("marks the current repository", () => {
    const { toggle } = setup();
    toggle();
    const items = screen.getAllByRole("menuitemradio");
    expect(items.map((i) => i.getAttribute("aria-checked"))).toEqual(["true", "false"]);
  });

  it("opens another repository and closes", () => {
    const { props, toggle } = setup();
    toggle();
    fireEvent.click(screen.getByRole("menuitem", { name: /Open another repository/ }));
    expect(props.onOpenAnother).toHaveBeenCalledOnce();
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("opens a recent repository, but not the current one", () => {
    const { props, toggle } = setup();
    toggle();
    fireEvent.click(screen.getByRole("menuitemradio", { name: "~/a" }));
    expect(props.onOpenRecent).not.toHaveBeenCalled();
    toggle();
    fireEvent.click(screen.getByRole("menuitemradio", { name: "~/b" }));
    expect(props.onOpenRecent).toHaveBeenCalledWith("/r/b");
  });

  it("clears recent repositories", () => {
    const { props, toggle } = setup();
    toggle();
    fireEvent.click(screen.getByRole("menuitem", { name: "Clear recent repositories" }));
    expect(props.onClearRecent).toHaveBeenCalledOnce();
  });

  it("closes with Escape and with a click outside", () => {
    const { toggle } = setup();
    toggle();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("menu")).toBeNull();
    toggle();
    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole("menu")).toBeNull();
  });
});

describe("long paths", () => {
  it("shows each repository's name and its parent path with the last folder in its own span", () => {
    const long =
      "~/Documents/projects/roadmap-oct-2026/very/long/path/to/many/nested/worktrees/of/the/project";
    render(
      <RepositorySelector
        current={{ root: "/r/a", label: `${long}/feat-a` }}
        recent={[
          { root: "/r/a", label: `${long}/feat-a` },
          { root: "/r/b", label: `${long}/feat-b` },
        ]}
        onOpenAnother={vi.fn()}
        onOpenRecent={vi.fn()}
        onClearRecent={vi.fn()}
      />,
    );
    const button = screen.getByRole("button", { name: `${long}/feat-a` });
    expect(button.textContent).toBe("feat-a");
    fireEvent.click(button);
    const row = screen.getByRole("menuitemradio", { name: `${long}/feat-b` });
    expect(row.textContent).toContain("feat-b");
    expect(row.textContent).toContain("~/Documents/projects/roadmap");
    expect(row.textContent).toContain("worktrees/of/the/");
    const tail = row.querySelector("[data-testid=parent-tail]");
    expect(tail?.textContent).toBe("\u200eproject\u200e");
    expect(row.getAttribute("title")).toBe("/r/b");
  });
});

describe("a repository directly under /", () => {
  it("shows its parent as one slash", () => {
    render(
      <RepositorySelector
        current={{ root: "/repo-0", label: "/repo-0" }}
        recent={[{ root: "/repo-0", label: "/repo-0" }]}
        onOpenAnother={vi.fn()}
        onOpenRecent={vi.fn()}
        onClearRecent={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "/repo-0" }));
    expect(screen.getByTestId("parent-path").textContent).toBe("/");
  });
});
