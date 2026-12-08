import type { LineChange } from "../views/commit/DiffViewer";

// A stand-in for the Monaco API that DiffViewer uses, for tests (Monaco itself needs a real
// browser). It records models, editors and options.
export type FakeModel = { text: string; language: string; disposed: boolean; dispose: () => void };

export type FakeEditor = {
  options: Record<string, unknown>;
  model: { original: FakeModel; modified: FakeModel } | null;
  disposed: boolean;
  changes: LineChange[];
  listeners: Set<() => void>;
  updateOptions: (o: Record<string, unknown>) => void;
  setModel: (m: { original: FakeModel; modified: FakeModel } | null) => void;
  dispose: () => void;
  onDidUpdateDiff: (cb: () => void) => { dispose: () => void };
  getLineChanges: () => LineChange[];
  fire: () => void;
};

export function fakeMonaco() {
  const models: FakeModel[] = [];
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
          },
        };
        models.push(m);
        return m;
      },
      createDiffEditor: (_host: HTMLElement, options: Record<string, unknown>) => {
        const e: FakeEditor = {
          options: { ...options },
          model: null,
          disposed: false,
          changes: [],
          listeners: new Set(),
          updateOptions: (o) => Object.assign(e.options, o),
          setModel: (m) => {
            e.model = m;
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
    live: () => models.filter((m) => !m.disposed),
    loaded: { monaco, workers: { created: 0, terminated: 0 } },
  };
}

export const change = (o: number, m: number): LineChange => ({
  originalStartLineNumber: o,
  originalEndLineNumber: o,
  modifiedStartLineNumber: m,
  modifiedEndLineNumber: m,
});
