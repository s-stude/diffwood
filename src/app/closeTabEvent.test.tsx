// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { createTabsStore, type TabsStore } from "./tabs";
import { CLOSE_TAB_EVENT, useCloseTabEvent } from "./closeTabEvent";
import { modalStore } from "./modal";

type Handler = () => void;
const listeners = vi.hoisted(() => ({
  handlers: new Set<() => void>(),
  pending: [] as (() => void)[],
  hold: false,
}));

vi.mock("@tauri-apps/api/event", () => ({
  listen: (name: string, handler: Handler) => {
    if (name !== "close-tab") return Promise.reject(new Error(name));
    listeners.handlers.add(handler);
    const unlisten = () => {
      listeners.handlers.delete(handler);
    };
    if (!listeners.hold) return Promise.resolve(unlisten);
    return new Promise((resolve) => listeners.pending.push(() => resolve(unlisten)));
  },
}));

afterEach(() => {
  cleanup();
  listeners.handlers.clear();
  listeners.pending = [];
  listeners.hold = false;
});

const flush = () => new Promise((r) => setTimeout(r, 0));
const emit = () => {
  for (const h of [...listeners.handlers]) h();
};

function Probe({ tabs }: { tabs: () => TabsStore | null }) {
  useCloseTabEvent(tabs);
  return null;
}

function withTabs(n: number) {
  const tabs = createTabsStore();
  for (let i = 1; i <= n; i++) {
    tabs.getState().open({
      oid: String(i).repeat(40),
      parents: [],
      author: "Ann",
      time: 0,
      subject: `s${i}`,
    });
  }
  return tabs;
}

describe("close-tab event", () => {
  it("closes the active commit tab once per event; on History it does nothing", async () => {
    expect(CLOSE_TAB_EVENT).toBe("close-tab");
    const tabs = withTabs(2);
    const get = () => tabs;
    render(<Probe tabs={get} />);
    await flush();
    emit();
    expect(tabs.getState().order).toHaveLength(1);
    tabs.getState().activate("history");
    emit();
    expect(tabs.getState()).toMatchObject({ active: "history" });
    expect(tabs.getState().order).toHaveLength(1);
  });

  it("does nothing while a panel is open", async () => {
    const tabs = withTabs(2);
    render(<Probe tabs={() => tabs} />);
    await flush();
    modalStore.getState().open("shortcuts");
    emit();
    modalStore.getState().close();
    expect(tabs.getState().order).toHaveLength(2);
    emit();
    expect(tabs.getState().order).toHaveLength(1);
  });

  it("a listener whose listen() resolves after the cleanup is removed at once", async () => {
    listeners.hold = true;
    const tabs = withTabs(3);
    const get = () => tabs;
    const first = render(<Probe tabs={get} />);
    first.unmount();
    render(<Probe tabs={get} />);
    for (const resolve of listeners.pending) resolve();
    await flush();
    expect(listeners.handlers.size).toBe(1);
    emit();
    expect(tabs.getState().order).toHaveLength(2);
  });

  it("an event before a disposed listener's listen() resolves does not reach it (batch 1 review)", async () => {
    listeners.hold = true;
    const tabs = withTabs(3);
    const get = () => tabs;
    const first = render(<Probe tabs={get} />);
    first.unmount();
    render(<Probe tabs={get} />);
    emit();
    expect(tabs.getState().order).toHaveLength(2);
    for (const resolve of listeners.pending) resolve();
    await flush();
    emit();
    expect(tabs.getState().order).toHaveLength(1);
  });

  it("with no repository open the event does nothing", async () => {
    render(<Probe tabs={() => null} />);
    await flush();
    expect(() => emit()).not.toThrow();
  });
});
