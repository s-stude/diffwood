// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render } from "@testing-library/react";
import { change, fakeMonaco } from "../../test/fakeMonaco";
import { FOLD_MAX_CHANGES } from "../../diff/options";
import DiffViewer, { type DiffInput, type DiffResult } from "./DiffViewer";

let fake = fakeMonaco();
let release: (() => void) | null = null;

vi.mock("../../diff/monaco", async (importOriginal) => {
  const real = await importOriginal<typeof import("../../diff/monaco")>();
  return {
    languageFor: real.languageFor,
    loadMonaco: () =>
      new Promise((resolve) => {
        release = () => resolve(fake.loaded);
      }),
  };
});

afterEach(cleanup);
beforeEach(() => {
  fake = fakeMonaco();
  release = null;
});

const input = (key: string, original: string, modified: string, path = "a.ts"): DiffInput => ({
  key,
  owner: "t",
  path,
  original,
  modified,
});

async function loaded() {
  await act(async () => {
    release?.();
    await Promise.resolve();
  });
}

describe("DiffViewer", () => {
  it("a file change creates two models (LF, language by name) and disposes the old two", async () => {
    const view = render(<DiffViewer input={input("1", "a\r\nb\r", "a\nc")} mode="split" />);
    await loaded();
    const [editor] = fake.editors;
    expect(editor.options).toMatchObject({
      readOnly: true,
      ignoreTrimWhitespace: false,
      useInlineViewWhenSpaceIsLimited: false,
      renderSideBySide: true,
      hideUnchangedRegions: { enabled: false, contextLineCount: 3 },
      renderMarginRevertIcon: false,
    });
    expect(fake.live().map((m) => [m.text, m.language])).toEqual([
      ["a\nb\n", "typescript"],
      ["a\nc", "typescript"],
    ]);
    const first = fake.live();
    fake.order.length = 0;
    view.rerender(<DiffViewer input={input("2", "x", "y", "build/Dockerfile")} mode="split" />);
    expect(first.every((m) => m.disposed)).toBe(true);
    expect(editor.viewModels.map((v) => v.disposed)).toEqual([true, false]);
    expect(fake.order).toEqual(["view model", "model", "model"]);
    expect(fake.live().map((m) => [m.text, m.language])).toEqual([
      ["x", "dockerfile"],
      ["y", "dockerfile"],
    ]);
    expect(editor.model?.original).toBe(fake.live()[0]);
    view.rerender(<DiffViewer input={null} mode="split" />);
    expect(fake.live()).toHaveLength(0);
    expect(editor.viewModels.every((v) => v.disposed)).toBe(true);
    expect(editor.model).toBeNull();
  });

  it("unmount disposes the editor, the view models and the models", async () => {
    const view = render(<DiffViewer input={input("1", "a", "b")} mode="split" />);
    await loaded();
    view.rerender(<DiffViewer input={input("2", "c", "d")} mode="split" />);
    view.unmount();
    expect(fake.editors[0].viewModels.every((v) => v.disposed)).toBe(true);
    expect(fake.editors[0].model).toBeNull();
    expect(fake.editors[0].disposed).toBe(true);
    expect(fake.live()).toHaveLength(0);
  });

  it("an unmount while Monaco is loading creates no editor and no model", async () => {
    const view = render(<DiffViewer input={input("1", "a", "b")} mode="split" />);
    view.unmount();
    await loaded();
    expect(fake.editors).toHaveLength(0);
    expect(fake.models).toHaveLength(0);
  });

  it("side by side and inline set renderSideBySide", async () => {
    const view = render(<DiffViewer input={input("1", "a", "b")} mode="split" />);
    await loaded();
    view.rerender(<DiffViewer input={input("1", "a", "b")} mode="inline" />);
    expect(fake.editors[0].options.renderSideBySide).toBe(false);
  });

  it("a late diff event of the old pair is ignored", async () => {
    const results: DiffResult[] = [];
    const onDiff = (r: DiffResult) => results.push(r);
    const view = render(<DiffViewer input={input("1", "a", "b")} mode="split" onDiff={onDiff} />);
    await loaded();
    const editor = fake.editors[0];
    const oldListeners = [...editor.listeners];
    view.rerender(<DiffViewer input={input("2", "c", "d")} mode="split" onDiff={onDiff} />);
    editor.changes = [change(1, 1), change(5, 5)];
    for (const cb of oldListeners) cb();
    expect(results).toEqual([]);
    editor.fire();
    expect(results).toEqual([{ key: "2", changes: editor.changes, quitEarly: false }]);
  });

  it("hides unchanged regions after the diff only up to FOLD_MAX_CHANGES changes", async () => {
    const folded = () =>
      (fake.editors[0].options.hideUnchangedRegions as { enabled: boolean }).enabled;
    const many = (n: number) => Array.from({ length: n }, (_, i) => change(i * 10 + 1, i * 10 + 1));
    const view = render(<DiffViewer input={input("1", "a", "b")} mode="split" />);
    await loaded();
    const editor = fake.editors[0];
    expect(folded()).toBe(false);
    editor.changes = many(FOLD_MAX_CHANGES);
    editor.fire();
    expect(folded()).toBe(true);
    view.rerender(<DiffViewer input={input("2", "c", "d")} mode="split" />);
    expect(folded()).toBe(false);
    editor.changes = many(FOLD_MAX_CHANGES + 1);
    editor.fire();
    expect(folded()).toBe(false);
    expect(editor.options.hideUnchangedRegions).toEqual({ enabled: false, contextLineCount: 3 });
  });
});
