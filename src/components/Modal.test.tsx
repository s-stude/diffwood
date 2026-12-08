// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createHistoryStore, type HistoryDeps } from "../app/history";
import { modalStore, useModal } from "../app/modal";
import { createTabsStore } from "../app/tabs";
import { useHistoryKeys } from "../views/history/useHistoryKeys";
import ShortcutsHelp from "./ShortcutsHelp";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

afterEach(() => {
  cleanup();
  modalStore.getState().close();
  document.body.innerHTML = "";
});

const never = () => new Promise<never>(() => undefined);

function history() {
  const deps: HistoryDeps = {
    getBranches: never,
    getRepositoryInfo: never,
    startHistory: never,
    getCommits: never,
    closeHistory: async () => undefined,
    nextIntent: async () => ({ epoch: 1, seq: 1 }),
    setRepositoryInfo: () => undefined,
  };
  return createHistoryStore("/r", 1, { kind: "branch", name: "main", unborn: false }, deps);
}

// The app layout: the views in #root, the panel portalled to body.
function App({ store }: { store: ReturnType<typeof history> }) {
  const modal = useModal();
  useHistoryKeys(store, createTabsStore());
  return (
    <>
      <button type="button">behind</button>
      {modal === "shortcuts" ? (
        <ShortcutsHelp onClose={() => modalStore.getState().close()} />
      ) : null}
    </>
  );
}

function mount() {
  const root = document.createElement("div");
  root.id = "root";
  document.body.appendChild(root);
  const store = history();
  render(<App store={store} />, { container: root });
  return { root, store, behind: screen.getByText("behind") };
}

describe("Modal frame", () => {
  it("focuses the close button, makes the app root inert and returns the focus on close", () => {
    const { root, behind } = mount();
    behind.focus();
    act(() => modalStore.getState().open("shortcuts"));
    const close = screen.getByRole("button", { name: "Close" });
    expect(document.activeElement).toBe(close);
    expect(root.inert).toBe(true);
    expect(screen.getByRole("dialog", { name: "Keyboard Shortcuts" })).toBeTruthy();
    act(() => fireEvent.click(close));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(root.inert).toBe(false);
    expect(document.activeElement).toBe(behind);
  });

  it("Tab and ⇧Tab stay inside the panel", () => {
    mount();
    act(() => modalStore.getState().open("shortcuts"));
    const dialog = screen.getByRole("dialog");
    const close = screen.getByRole("button", { name: "Close" });
    const tab = fireEvent.keyDown(dialog, { key: "Tab" });
    expect(tab).toBe(false);
    expect(document.activeElement).toBe(close);
    const back = fireEvent.keyDown(dialog, { key: "Tab", shiftKey: true });
    expect(back).toBe(false);
    expect(document.activeElement).toBe(close);
  });

  it("a click on the backdrop closes it; a click on the panel does not", () => {
    mount();
    act(() => modalStore.getState().open("shortcuts"));
    act(() => fireEvent.mouseDown(screen.getByRole("dialog")));
    expect(modalStore.getState().kind).toBe("shortcuts");
    act(() => fireEvent.mouseDown(screen.getByTestId("modal-backdrop")));
    expect(modalStore.getState().kind).toBeNull();
  });

  it("Esc closes only the panel; the drawer behind stays open", () => {
    const { store } = mount();
    store.setState({ drawer: true });
    act(() => modalStore.getState().open("shortcuts"));
    act(() => {
      fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    });
    expect(modalStore.getState().kind).toBeNull();
    expect(store.getState().drawer).toBe(true);
    act(() => {
      fireEvent.keyDown(document.body, { key: "Escape" });
    });
    expect(store.getState().drawer).toBe(false);
  });

  it("lists every group", () => {
    mount();
    act(() => modalStore.getState().open("shortcuts"));
    for (const title of ["App", "History", "Commit tab"])
      expect(screen.getByText(title)).toBeTruthy();
    expect(screen.getByText("⌘/")).toBeTruthy();
  });
});

describe("the repository menu behind a panel", () => {
  it("Esc closes the panel and leaves the open menu as it is", async () => {
    const { default: RepositorySelector } = await import("./RepositorySelector");
    render(
      <RepositorySelector
        current={{ root: "/r/a", label: "~/r/a" }}
        recent={[]}
        onOpenAnother={() => undefined}
        onOpenRecent={() => undefined}
        onClearRecent={() => undefined}
      />,
    );
    act(() => fireEvent.click(screen.getByRole("button", { name: /~\/r\/a/ })));
    expect(screen.getByRole("menu")).toBeTruthy();
    act(() => modalStore.getState().open("shortcuts"));
    render(<ShortcutsHelp onClose={() => modalStore.getState().close()} />);
    act(() => {
      fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    });
    expect(modalStore.getState().kind).toBeNull();
    expect(screen.queryByRole("menu")).not.toBeNull();
  });
});

describe("NoticesView", () => {
  it("shows the bundled text, or the error", async () => {
    const { default: NoticesView } = await import("./NoticesView");
    const close = vi.fn();
    const { unmount } = render(
      <NoticesView onClose={close} load={async () => "THIRD-PARTY NOTICES — x"} />,
    );
    expect(await screen.findByText("THIRD-PARTY NOTICES — x")).toBeTruthy();
    unmount();
    render(<NoticesView onClose={close} load={() => Promise.reject(new Error("gone"))} />);
    expect((await screen.findByRole("alert")).textContent).toBe("The notices could not be read.");
  });
});
