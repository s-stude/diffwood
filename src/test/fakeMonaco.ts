import type { LineChange } from "../views/commit/DiffViewer";

// A stand-in for the Monaco API that DiffViewer uses, for tests (Monaco itself needs a real
// browser). It records models, editors and options.
export type FakeModel = { text: string; language: string; disposed: boolean; dispose: () => void };

export type FakeViewModel = {
  model: { original: FakeModel; modified: FakeModel };
  disposed: boolean;
  dispose: () => void;
};

export type FakeEditor = {
  options: Record<string, unknown>;
  model: { original: FakeModel; modified: FakeModel } | null;
  viewModels: FakeViewModel[];
  createViewModel: (m: { original: FakeModel; modified: FakeModel }) => FakeViewModel;
  disposed: boolean;
  changes: LineChange[];
  listeners: Set<() => void>;
  updateOptions: (o: Record<string, unknown>) => void;
  setModel: (vm: FakeViewModel | null) => void;
  dispose: () => void;
  onDidUpdateDiff: (cb: () => void) => { dispose: () => void };
  getLineChanges: () => LineChange[];
  fire: () => void;
  revealed: string[];
  quitEarly: boolean;
  getModifiedEditor: () => FakeSide;
  getOriginalEditor: () => FakeSide;
  getDiffComputationResult: () => { quitEarly: boolean };
  saves: number;
  calls: string[];
  marks: { original: string[]; modified: string[] };
  saveViewState: () => FakeView;
  restoreViewState: (v: FakeView) => void;
};

// A view state names its pair's original text and a serial number, so tests can tell which
// snapshot was restored into which pair.
export type FakeView = { n: number; text: string; original: string; modified: string };

type Range = { startLineNumber: number; endLineNumber: number };

export type FakeSide = {
  revealLineInCenter: (line: number) => void;
  revealRangeInCenterIfOutsideViewport: (r: Range) => void;
  restoreViewState: (v: string) => void;
  getScrollLeft: () => number;
  setScrollLeft: (left: number) => void;
  createDecorationsCollection: () => {
    set: (d: { range: Range; options: { className?: string } }[]) => void;
    clear: () => void;
  };
};

export function fakeMonaco() {
  const models: FakeModel[] = [];
  const order: string[] = [];
  const editors: FakeEditor[] = [];
  const monaco = {
    editor: {
      createModel: (text: string, language: string) => {
        const m: FakeModel = {
          text,
          language,
          disposed: false,
          dispose: () => {
            m.disposed = true;
            order.push("model");
          },
        };
        models.push(m);
        return m;
      },
      createDiffEditor: (_host: HTMLElement, options: Record<string, unknown>) => {
        const e: FakeEditor = {
          options: { ...options },
          model: null,
          viewModels: [],
          createViewModel: (model) => {
            const vm: FakeViewModel = {
              model,
              disposed: false,
              dispose: () => {
                vm.disposed = true;
                order.push("view model");
              },
            };
            e.viewModels.push(vm);
            return vm;
          },
          disposed: false,
          changes: [],
          listeners: new Set(),
          updateOptions: (o) => Object.assign(e.options, o),
          setModel: (vm) => {
            e.model = vm ? vm.model : null;
          },
          dispose: () => {
            e.disposed = true;
          },
          onDidUpdateDiff: (cb) => {
            e.listeners.add(cb);
            return { dispose: () => e.listeners.delete(cb) };
          },
          getLineChanges: () => e.changes,
          fire: () => {
            for (const cb of [...e.listeners]) cb();
          },
          revealed: [],
          quitEarly: false,
          getModifiedEditor: () => ({
            revealLineInCenter: (line) => e.revealed.push(`modified ${line}`),
            revealRangeInCenterIfOutsideViewport: (r) =>
              e.revealed.push(`modified ${r.startLineNumber}`),
            createDecorationsCollection: () => ({
              set: (d) => {
                e.marks.modified = d.map(
                  (x) =>
                    `${x.range.startLineNumber}-${x.range.endLineNumber} ${x.options.className}`,
                );
              },
              clear: () => {
                e.marks.modified = [];
              },
            }),
            restoreViewState: (v) =>
              e.calls.push(`restore modified ${v} into ${e.model?.original.text}`),
            getScrollLeft: () => 0,
            setScrollLeft: (left) => e.calls.push(`scroll modified ${left}`),
          }),
          getOriginalEditor: () => ({
            revealLineInCenter: (line) => e.revealed.push(`original ${line}`),
            revealRangeInCenterIfOutsideViewport: (r) =>
              e.revealed.push(`original ${r.startLineNumber}`),
            createDecorationsCollection: () => ({
              set: (d) => {
                e.marks.original = d.map(
                  (x) =>
                    `${x.range.startLineNumber}-${x.range.endLineNumber} ${x.options.className}`,
                );
              },
              clear: () => {
                e.marks.original = [];
              },
            }),
            restoreViewState: (v) =>
              e.calls.push(`restore original ${v} into ${e.model?.original.text}`),
            getScrollLeft: () => 0,
            setScrollLeft: (left) => e.calls.push(`scroll original ${left}`),
          }),
          getDiffComputationResult: () => ({ quitEarly: e.quitEarly }),
          saves: 0,
          calls: [],
          marks: { original: [], modified: [] },
          saveViewState: () => {
            const n = ++e.saves;
            const text = e.model?.original.text ?? "";
            e.calls.push(`save ${n} of ${text}`);
            return { n, text, original: `o${n}`, modified: `m${n}` };
          },
          restoreViewState: (v) => e.calls.push(`restore ${v.n} into ${e.model?.original.text}`),
        };
        editors.push(e);
        return e;
      },
    },
    languages: {
      getLanguages: () => [
        { id: "typescript", extensions: [".ts", ".tsx"] },
        { id: "dockerfile", extensions: [".dockerfile"], filenames: ["Dockerfile"] },
      ],
    },
  };
  return {
    monaco,
    models,
    editors,
    order,
    live: () => models.filter((m) => !m.disposed),
    loaded: { monaco, workers: { created: 0, terminated: 0 } },
  };
}

export const change = (o: number, m: number, deletion = false): LineChange => ({
  originalStartLineNumber: o,
  originalEndLineNumber: o,
  modifiedStartLineNumber: m,
  modifiedEndLineNumber: deletion ? 0 : m,
});
