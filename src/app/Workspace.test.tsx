// @vitest-environment happy-dom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { Commit, CommitDetails } from "../services/types";
import { CommitList } from "./commitList";
import { createDetailsStore, type DetailsDeps } from "./details";
import { createFileDiffStore } from "./fileDiff";
import { createHistoryStore, type HistoryDeps } from "./history";
import { activeTab, createTabsStore } from "./tabs";
import { Views } from "./Workspace";
import { appStore } from "./store";
import { defaultPreferences } from "./preferences";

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

    act(() => tabs.getState().open(commit(1)));
    act(() => tabs.getState().open(commit(3)));
    act(() => tabs.getState().activate(commit(2).oid));
    act(() => tabs.getState().activate("history"));
    expect(screen.getByTestId("history-view")).toBe(history);
    expect(history.inert).toBe(false);
    expect(store.getState().selection?.index).toBe(1);
    expect(store.getState().drawer).toBe(true);
    expect(screen.getByLabelText("Commit details")).toBeTruthy();
  });

  it("Enter, a row double-click, a drawer file double-click and Open in tab open or activate the right tab", async () => {
    const deps: HistoryDeps = {
      getBranches: never,
      getRepositoryInfo: never,
      startHistory: never,
      getCommits: never,
      closeHistory: async () => undefined,
      nextIntent: async () => ({ epoch: 1, seq: 1 }),
      setRepositoryInfo: () => undefined,
    };
    const person = { name: "Ann", email: "a@x", time: 0 };
    const drawerDeps: DetailsDeps = {
      getCommitDetails: async (_i, _r, oid, base): Promise<CommitDetails> => ({
        oid,
        parents: ["a".repeat(40)],
        author: person,
        committer: person,
        message: "m",
        base,
        files: [{ status: "M", path: "f.txt", additions: 1, deletions: 1 }],
        totalFiles: 1,
        additions: 1,
        deletions: 1,
        notes: [],
      }),
      closeDetails: async () => undefined,
      nextIntent: async () => ({ epoch: 1, seq: 1 }),
      delayMs: 0,
    };
    const store = createHistoryStore(
      "/r",
      1,
      { kind: "branch", name: "main", unborn: false },
      deps,
    );
    store.setState({
      list: CommitList.of([commit(1), commit(2), commit(3)]),
      count: 3,
      done: true,
    });
    const tabs = createTabsStore();
    render(
      <Views
        store={store}
        details={createDetailsStore("/r", drawerDeps)}
        tabs={tabs}
        tabDetails={createDetailsStore("/r", { ...drawerDeps, getCommitDetails: never })}
        fileDiff={createFileDiffStore("/r", {
          getFileDiff: never,
          closeFileDiff: async () => undefined,
          nextIntent: async () => ({ epoch: 1, seq: 1 }),
        })}
      />,
    );
    const row = (n: number) =>
      screen
        .getAllByText(`subject ${n}`)
        .map((e) => e.closest("[role=row]"))
        .find((e) => e !== null)!;
    act(() => store.getState().selectAt(0));
    act(() => {
      fireEvent.keyDown(window, { key: "Enter" });
    });
    expect(tabs.getState().active).toBe(commit(1).oid);
    act(() => tabs.getState().activate("history"));
    fireEvent.doubleClick(row(2));
    expect(tabs.getState().order).toEqual([commit(1).oid, commit(2).oid]);
    act(() => tabs.getState().activate("history"));
    fireEvent.doubleClick(row(1));
    expect(tabs.getState().order).toEqual([commit(1).oid, commit(2).oid]);
    expect(tabs.getState().active).toBe(commit(1).oid);
    act(() => tabs.getState().activate("history"));
    act(() => store.getState().selectAt(2));
    fireEvent.doubleClick(await screen.findByText("f.txt"));
    expect(tabs.getState().active).toBe(commit(3).oid);
    expect(activeTab(tabs.getState())?.fileKey).toBe("u:f.txt");
    expect(activeTab(tabs.getState())?.parent).toBe(0);
    act(() => tabs.getState().activate("history"));
    act(() => store.getState().selectAt(1));
    await waitFor(() => expect(screen.getByRole("button", { name: "Open in tab" })).toBeTruthy());
    fireEvent.click(screen.getByRole("button", { name: "Open in tab" }));
    expect(tabs.getState().active).toBe(commit(2).oid);
    expect(tabs.getState().order).toHaveLength(3);
  });
});

describe("sidebar width", () => {
  it("History and the commit tab show the saved width from the first frame; a drag changes both", () => {
    appStore.setState({ preferences: { ...defaultPreferences(), sidebarWidth: 300 } });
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
    const tabs = createTabsStore();
    const { container } = render(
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
    const branches = container.querySelector("aside")!;
    expect(branches.style.width).toBe("300px");
    act(() => tabs.getState().open(commit(1)));
    const files = screen.getByLabelText("Changed files");
    expect(files.style.width).toBe("300px");
    const [historyHandle] = screen.getAllByRole("separator", { name: "Resize sidebar" });
    fireEvent.pointerDown(historyHandle, { clientX: 300, pointerId: 1 });
    fireEvent.pointerMove(historyHandle, { clientX: 2000, pointerId: 1 });
    expect(branches.style.width).toBe("420px");
    expect(files.style.width).toBe("420px");
    fireEvent.pointerMove(historyHandle, { clientX: 0, pointerId: 1 });
    fireEvent.pointerUp(historyHandle, { clientX: 0, pointerId: 1 });
    expect(appStore.getState().preferences.sidebarWidth).toBe(180);
    expect(files.style.width).toBe("180px");
  });
});
