// @vitest-environment happy-dom
import { useState } from "react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ChangedFile } from "../services/types";
import FileTree from "./FileTree";

afterEach(cleanup);

beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, "clientHeight", {
    configurable: true,
    get: () => 480,
  });
  Object.defineProperty(HTMLElement.prototype, "clientWidth", {
    configurable: true,
    get: () => 320,
  });
});

const f = (path: string, extra: Partial<ChangedFile> = {}): ChangedFile => ({
  status: "M",
  path,
  oldKind: "file",
  newKind: "file",
  additions: 2,
  deletions: 1,
  ...extra,
});

function Selectable(props: {
  files: ChangedFile[];
  collapsed: Set<string>;
  onToggle: (key: string) => void;
  onOpen?: (key: string) => void;
  filter?: string;
  initial?: string | null;
}) {
  const [selected, setSelected] = useState<string | null>(props.initial ?? null);
  return <FileTree {...props} selected={selected} onSelect={setSelected} />;
}

const show = (
  files: ChangedFile[],
  collapsed = new Set<string>(),
  onToggle = vi.fn(),
  extra: { onOpen?: (key: string) => void; filter?: string; initial?: string | null } = {},
) => {
  render(<Selectable files={files} collapsed={collapsed} onToggle={onToggle} {...extra} />);
  return onToggle;
};
const row = async (name: string) => (await screen.findByText(name)).closest("[role=treeitem]")!;

describe("FileTree", () => {
  it("shows status letters with their colors, counts, bin and sub; D is struck through", async () => {
    show([
      f("a.txt", { status: "A", deletions: 0 }),
      f("d.txt", { status: "D", deletions: 4, additions: 0 }),
      f("img.png", { binary: true, additions: null, deletions: null }),
      f("mods/lib", {
        newKind: "submodule",
        oldKind: "submodule",
        additions: null,
        deletions: null,
      }),
      f("r.txt", { status: "R", oldPath: "q.txt", similarity: 90 }),
    ]);
    const a = await row("a.txt");
    expect(a.textContent).toContain("+2");
    expect(a.querySelector(".text-addfg")?.textContent).toBe("A");
    const d = await row("d.txt");
    expect(screen.getByText("d.txt").className).toContain("line-through");
    expect(d.querySelector(".text-delfg")?.textContent).toBe("D");
    expect(d.textContent).toContain("−4");
    expect((await row("img.png")).textContent).toContain("bin");
    expect((await row("lib")).textContent).toContain("sub");
    const r = await row("r.txt");
    expect(r.getAttribute("title")).toBe("Renamed: r.txt (from q.txt)");
    expect(r.querySelector(".text-acc")?.textContent).toBe("R");
  });

  it("shows no counts and no bin without line counts (partial clone)", async () => {
    show([f("x.txt", { additions: null, deletions: null })]);
    const x = await row("x.txt");
    expect(x.textContent).toBe("Mx.txt");
  });

  it("colliding names are separate rows with separate selection and a title", async () => {
    show([
      f("lat�.txt", { pathBytes: "6c6174e92e747874" }),
      f("lat�.txt", { pathBytes: "6c6174ff2e747874" }),
      f("lat�.txt"),
    ]);
    const rows = (await screen.findAllByText("lat�.txt")).map((e) => e.closest("[role=treeitem]")!);
    expect(rows).toHaveLength(3);
    fireEvent.click(rows[1]);
    expect(rows.map((r) => r.getAttribute("aria-selected"))).toEqual(["false", "true", "false"]);
    expect(rows.filter((r) => r.getAttribute("title")?.includes("name is not UTF-8"))).toHaveLength(
      2,
    );
  });

  it("a BOM name and a plain name are separate folders and separately selected", async () => {
    show([
      f("\ufeffdir/bad\ufffd.txt", { pathBytes: "efbbbf6469722f626164ff2e747874" }),
      f("dir/bad\ufffd.txt", { pathBytes: "6469722f626164ff2e747874" }),
    ]);
    const rows = (await screen.findAllByText("bad\ufffd.txt")).map((e) =>
      e.closest("[role=treeitem]")!,
    );
    expect(rows).toHaveLength(2);
    fireEvent.click(rows[0]);
    expect(rows.map((r) => r.getAttribute("aria-selected"))).toEqual(["true", "false"]);
  });

  it("a folder click calls onToggle with its key; a collapsed folder hides its files", async () => {
    const onToggle = show([f("src/a.ts"), f("src/b.ts")]);
    fireEvent.click(await row("src"));
    expect(onToggle).toHaveBeenCalledWith("u:src");
    cleanup();
    show([f("src/a.ts"), f("src/b.ts")], new Set(["u:src"]));
    expect((await row("src")).getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByText("a.ts")).toBeNull();
  });

  it("10 000 files render only the visible rows", async () => {
    show(Array.from({ length: 10_000 }, (_, i) => f(`file-${String(i).padStart(5, "0")}.txt`)));
    await screen.findByText("file-00000.txt");
    const shown = screen.getAllByRole("treeitem").length;
    expect(shown).toBeGreaterThan(10);
    expect(shown).toBeLessThan(100);
  });

  it("a double-click opens the file by its key", async () => {
    const onOpen = vi.fn();
    show([f("src/a.ts"), f("b.ts")], new Set(), vi.fn(), { onOpen });
    fireEvent.doubleClick(await row("a.ts"));
    expect(onOpen).toHaveBeenCalledWith("u:src/u:a.ts");
  });

  it("the filter shows matching files and their folders, open, case-insensitive", async () => {
    show(
      [f("src/app/Main.ts"), f("src/app/other.ts"), f("lib/main.rs"), f("README.md")],
      new Set(["u:src/u:app", "u:lib"]),
      vi.fn(),
      { filter: "MAIN" },
    );
    await row("Main.ts");
    const names = screen.getAllByRole("treeitem").map((r) => r.textContent);
    expect(names.map((n) => n?.replace(/[+−].*$/, "").replace(/^M/, ""))).toEqual([
      "lib",
      "main.rs",
      "src/app",
      "Main.ts",
    ]);
  });

  it("keeps the selected key while its row is hidden by the filter", async () => {
    const files = [f("a.ts"), f("b.ts")];
    const view = render(
      <FileTree
        files={files}
        collapsed={new Set()}
        onToggle={vi.fn()}
        selected="u:a.ts"
        onSelect={vi.fn()}
        filter="b"
      />,
    );
    expect(screen.queryByText("a.ts")).toBeNull();
    view.rerender(
      <FileTree
        files={files}
        collapsed={new Set()}
        onToggle={vi.fn()}
        selected="u:a.ts"
        onSelect={vi.fn()}
        filter=""
      />,
    );
    expect((await row("a.ts")).getAttribute("aria-selected")).toBe("true");
  });
});
