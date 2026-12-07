// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { drawerWidthFor } from "./drawerWidth";
import ResizeHandle from "./ResizeHandle";

afterEach(cleanup);

describe("drawerWidthFor", () => {
  it("clamps at 260 and 560 and keeps the table at least 340 px", () => {
    expect(drawerWidthFor(100, 2000)).toBe(260);
    expect(drawerWidthFor(900, 2000)).toBe(560);
    expect(drawerWidthFor(320, 2000)).toBe(320);
    expect(drawerWidthFor(500, 800)).toBe(460);
    expect(drawerWidthFor(500, 500)).toBe(260);
    expect(drawerWidthFor(320, 0)).toBe(260);
  });
});

describe("ResizeHandle", () => {
  it("dragging left widens, dragging right narrows, within the clamp", () => {
    const onResize = vi.fn();
    render(<ResizeHandle width={320} clamp={(w) => drawerWidthFor(w, 1000)} onResize={onResize} />);
    const handle = screen.getByRole("separator");
    fireEvent.pointerDown(handle, { clientX: 500, pointerId: 1 });
    fireEvent.pointerMove(handle, { clientX: 450, pointerId: 1 });
    expect(onResize).toHaveBeenLastCalledWith(370);
    fireEvent.pointerMove(handle, { clientX: 100, pointerId: 1 });
    expect(onResize).toHaveBeenLastCalledWith(560);
    fireEvent.pointerMove(handle, { clientX: 900, pointerId: 1 });
    expect(onResize).toHaveBeenLastCalledWith(260);
    fireEvent.pointerUp(handle, { clientX: 900, pointerId: 1 });
    onResize.mockClear();
    fireEvent.pointerMove(handle, { clientX: 400, pointerId: 1 });
    expect(onResize).not.toHaveBeenCalled();
  });
});
