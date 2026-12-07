// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createHistoryStore, type HistoryDeps } from "../../app/history";
import type { Head, Ref, RefKind } from "../../services/types";
import BranchExplorer from "./BranchExplorer";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

afterEach(cleanup);

const ref = (
  name: string,
  kind: RefKind = "local",
  target: string | null = "f".repeat(40),
): Ref => {
  const prefix = { local: "refs/heads/", remote: "refs/remotes/", tag: "refs/tags/" }[kind];
  return { full: prefix + name, name, kind, target };
};

const never = () => new Promise<never>(() => undefined);

function setup(head: Head = { kind: "branch", name: "main", unborn: false }) {
  const deps: HistoryDeps = {
    getBranches: never,
    getRepositoryInfo: never,
    startHistory: vi.fn(never),
    getCommits: never,
    closeHistory: async () => undefined,
    nextIntent: async () => ({ epoch: 1, seq: 1 }),
    setRepositoryInfo: () => undefined,
  };
  const store = createHistoryStore("/r/a", 1, head, deps);
  store.setState({
    refs: [
      ref("main"),
      ref("feat/login"),
      ref("origin/main", "remote"),
      ref("v1", "tag"),
      ref("treetag", "tag", null),
    ],
    selected: "refs/heads/main",
  });
  render(<BranchExplorer store={store} />);
  const button = (name: RegExp) => screen.getByRole("button", { name });
  return { store, deps, button };
}

describe("BranchExplorer", () => {
  it("shows sections with counts; Tags start collapsed", () => {
    const { button } = setup();
    expect(button(/^Local\s*2$/)).toBeTruthy();
    expect(button(/^Remote\s*1$/)).toBeTruthy();
    expect(button(/^Tags\s*2$/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^v1/ })).toBeNull();
    expect(button(/^login/)).toBeTruthy();
  });

  it("collapses and opens sections and folders", () => {
    const { button } = setup();
    fireEvent.click(button(/^feat$/));
    expect(screen.queryByRole("button", { name: /^login/ })).toBeNull();
    fireEvent.click(button(/^feat$/));
    expect(button(/^login/)).toBeTruthy();
    fireEvent.click(button(/^Tags/));
    expect(button(/^v1/)).toBeTruthy();
  });

  it("search with no match offers to clear it", () => {
    setup();
    fireEvent.change(screen.getByLabelText("Search branches"), { target: { value: "zzz" } });
    expect(screen.getByText(/No branches match “zzz”/)).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: "Clear search" }).at(-1)!);
    expect(screen.getByRole("button", { name: /^Local/ })).toBeTruthy();
  });

  it("search opens collapsed sections and marks the match", () => {
    setup();
    fireEvent.change(screen.getByLabelText("Search branches"), { target: { value: "V1" } });
    const mark = screen.getByText("v1", { selector: "mark" });
    expect(mark).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Local/ })).toBeNull();
  });

  it("marks the checked-out branch and selects a row without a checkout", async () => {
    const { store, deps, button } = setup();
    expect(screen.getAllByTestId("head-dot")).toHaveLength(1);
    const mains = screen.getAllByRole("button", { name: /^main$/ });
    expect(mains.map((b) => b.getAttribute("aria-current"))).toEqual(["true", null]);
    fireEvent.click(button(/^login/));
    expect(store.getState().selected).toBe("refs/heads/feat/login");
    await new Promise((r) => setTimeout(r, 0));
    expect(deps.startHistory).toHaveBeenCalledWith(
      { epoch: 1, seq: 1 },
      "/r/a",
      "refs/heads/feat/login",
    );
  });

  it("a detached HEAD gets its own first row in Local", () => {
    const { store } = setup({ kind: "detached", oid: "abc1234def".padEnd(40, "0") });
    const row = screen.getByRole("button", { name: /HEAD \(detached at abc1234\)/ });
    act(() => {
      fireEvent.click(row);
    });
    expect(store.getState().selected).toBe("HEAD");
  });

  it("a tag that does not point to a commit cannot be selected", () => {
    const { store, button } = setup();
    fireEvent.click(button(/^Tags/));
    const row = button(/^treetag/);
    expect((row as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(row);
    expect(store.getState().selected).toBe("refs/heads/main");
  });
});
