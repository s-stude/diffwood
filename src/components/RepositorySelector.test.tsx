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
