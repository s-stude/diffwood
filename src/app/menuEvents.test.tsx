// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { useMenuEvents } from "./menuEvents";

type Handler = () => void;
const listeners = vi.hoisted(() => ({
  handlers: new Map<string, Set<() => void>>(),
  pending: [] as (() => void)[],
  hold: false,
}));

vi.mock("@tauri-apps/api/event", () => ({
  listen: (name: string, handler: Handler) => {
    const set = listeners.handlers.get(name) ?? new Set();
    listeners.handlers.set(name, set);
    set.add(handler);
    const unlisten = () => {
      set.delete(handler);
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
const emit = (name: string) => {
  for (const h of [...(listeners.handlers.get(name) ?? [])]) h();
};

function Probe({ handlers }: { handlers: Record<string, () => void> }) {
  useMenuEvents(handlers);
  return null;
}

describe("menu events", () => {
  it("each event runs its handler once", async () => {
    const refresh = vi.fn();
    const open = vi.fn();
    render(<Probe handlers={{ refresh, "open-repository": open }} />);
    await flush();
    emit("refresh");
    emit("open-repository");
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(open).toHaveBeenCalledTimes(1);
  });

  it("two mounts (a listen that resolves after the cleanup) give one action per event", async () => {
    listeners.hold = true;
    const refresh = vi.fn();
    const handlers = { refresh };
    const first = render(<Probe handlers={handlers} />);
    first.unmount();
    render(<Probe handlers={handlers} />);
    for (const resolve of listeners.pending) resolve();
    await flush();
    emit("refresh");
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(listeners.handlers.get("refresh")?.size).toBe(1);
  });
});
