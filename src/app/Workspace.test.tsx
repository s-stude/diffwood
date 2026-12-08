// @vitest-environment happy-dom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import type { Commit } from "../services/types";
import { CommitList } from "./commitList";
import { createDetailsStore, type DetailsDeps } from "./details";
import { createFileDiffStore } from "./fileDiff";
import { createHistoryStore, type HistoryDeps } from "./history";
import { createTabsStore } from "./tabs";
import { Views } from "./Workspace";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn().mockResolvedValue(null) }));
vi.mock("@tauri-apps/plugin-clipboard-manager", () => ({ writeText: vi.fn() }));
vi.mock("../diff/monaco", () => ({
  loadMonaco: () => new Promise(() => undefined),
  languageFor: () => "plaintext",
}));

afterEach(cleanup);

beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, "clientHeight", {
    configurable: true,
    get: () => 600,
  });
  Object.defineProperty(HTMLElement.prototype, "clientWidth", {
    configurable: true,
    get: () => 1200,
  });
});

const never = () => new Promise<never>(() => undefined);
const commit = (i: number): Commit => ({
  oid: `${i.toString(16).padStart(7, "0")}${"0".repeat(33)}`,
  parents: ["a".repeat(40)],
  author: `Author ${i}`,
  time: 1_700_000_000 + i,
  subject: `subject ${i}`,
});

describe("Views", () => {
  it("both views stay mounted; the inactive one is invisible and inert; History keeps its state", async () => {
    const deps: HistoryDeps = {
      getBranches: never,
      getRepositoryInfo: never,
      startHistory: never,
      getCommits: never,
      closeHistory: async () => undefined,
      nextIntent: async () => ({ epoch: 1, seq: 1 }),
      setRepositoryInfo: () => undefined,
    };
    const detailsDeps: DetailsDeps = {
      getCommitDetails: never,
      closeDetails: async () => undefined,
      nextIntent: async () => ({ epoch: 1, seq: 1 }),
    };
    const store = createHistoryStore(
      "/r",
      1,
      { kind: "branch", name: "main", unborn: false },
      deps,
    );
    const commits = [commit(1), commit(2), commit(3)];
    store.setState({ list: CommitList.of(commits), count: 3, done: true });
    const tabs = createTabsStore();
    render(
      <Views
        store={store}
        details={createDetailsStore("/r", detailsDeps)}
        tabs={tabs}
        tabDetails={createDetailsStore("/r", detailsDeps)}
        fileDiff={createFileDiffStore("/r", {
          getFileDiff: never,
          closeFileDiff: async () => undefined,
          nextIntent: async () => ({ epoch: 1, seq: 1 }),
        })}
      />,
    );
    act(() => store.getState().selectAt(1));
    const history = screen.getByTestId("history-view");
    const view = screen.getByTestId("commit-view");
    expect(history.className).not.toContain("invisible");
    expect(view.className).toContain("invisible");
    expect(view.inert).toBe(true);

    act(() => tabs.getState().open(commit(2)));
    expect(history.className).toContain("invisible");
    expect(history.inert).toBe(true);
    expect(view.inert).toBe(false);
    expect(screen.getByTestId("history-view")).toBe(history);

    act(() => tabs.getState().activate("history"));
    expect(history.inert).toBe(false);
    expect(store.getState().selection?.index).toBe(1);
    expect(store.getState().drawer).toBe(true);
    expect(screen.getByLabelText("Commit details")).toBeTruthy();
  });
});
