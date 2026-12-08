import { useEffect, useRef, useState } from "react";
import type { editor as MonacoEditor } from "monaco-editor/editor";
import type { DiffMode } from "../../app/tabs";
import { languageFor, loadMonaco, type Loaded } from "../../diff/monaco";
import { devDiff } from "../../diff/devDiff";
import { DIFF_OPTIONS } from "../../diff/options";
import { toLF } from "../../services/diffText";

export type DiffInput = { key: string; path: string; original: string; modified: string };

export type LineChange = {
  originalStartLineNumber: number;
  originalEndLineNumber: number;
  modifiedStartLineNumber: number;
  modifiedEndLineNumber: number;
};

export type DiffResult = { key: string; changes: LineChange[]; quitEarly: boolean };

type Props = {
  input: DiffInput | null;
  mode: DiffMode;
  onDiff?: (result: DiffResult) => void;
  onEditor?: (editor: MonacoEditor.IStandaloneDiffEditor | null) => void;
};

type Live = {
  loaded: Loaded;
  editor: MonacoEditor.IStandaloneDiffEditor;
  models: MonacoEditor.ITextModel[];
  viewModel: MonacoEditor.IDiffEditorViewModel | null;
  generation: number;
};

// A raw model pair given to `setModel` makes a diff view model that the widget never disposes
// (Monaco 0.58.0 `diffEditorWidget.js` `setModel`), so its diff computation and observers live on.
// The view model is ours: made with `createViewModel` and disposed before its text models.
function release(vm: MonacoEditor.IDiffEditorViewModel | null, models: MonacoEditor.ITextModel[]) {
  vm?.dispose();
  for (const m of models) m.dispose();
}

// `quitEarly` is not in the public type of the widget (docs/plans/completed/m5a-diff.md, Monaco wrapper).
function quitEarly(editor: MonacoEditor.IStandaloneDiffEditor): boolean {
  const e = editor as unknown as {
    getDiffComputationResult?: () => { quitEarly?: boolean } | null;
  };
  return e.getDiffComputationResult?.()?.quitEarly === true;
}

// One Monaco diff editor for the life of the commit view. Each file gets two new models (LF
// text, language by file name) in a view model of ours; the old view model and pair are disposed
// after `setModel`. Unmount disposes the editor, the view model and the models; a load that ends
// after the unmount creates nothing.
export default function DiffViewer({ input, mode, onDiff, onEditor }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const live = useRef<Live | null>(null);
  const [ready, setReady] = useState(false);
  const callbacks = useRef({ onDiff, onEditor });
  useEffect(() => {
    callbacks.current = { onDiff, onEditor };
  });

  useEffect(() => {
    let mounted = true;
    void loadMonaco().then((loaded) => {
      if (!mounted || !host.current) return;
      devDiff.loaded = loaded;
      const editor = loaded.monaco.editor.createDiffEditor(host.current, DIFF_OPTIONS);
      live.current = { loaded, editor, models: [], viewModel: null, generation: 0 };
      callbacks.current.onEditor?.(editor);
      setReady(true);
    });
    return () => {
      mounted = false;
      const l = live.current;
      live.current = null;
      if (!l) return;
      callbacks.current.onEditor?.(null);
      l.editor.setModel(null);
      l.editor.dispose();
      release(l.viewModel, l.models);
    };
  }, []);

  useEffect(() => {
    live.current?.editor.updateOptions({ renderSideBySide: mode === "split" });
  }, [ready, mode]);

  useEffect(() => {
    const l = live.current;
    if (!ready || !l) return;
    const generation = ++l.generation;
    const old = l.models;
    const oldViewModel = l.viewModel;
    if (!input) {
      l.editor.setModel(null);
      l.models = [];
      l.viewModel = null;
      release(oldViewModel, old);
      return;
    }
    const { monaco } = l.loaded;
    const language = languageFor(monaco.languages.getLanguages(), input.path);
    const original = monaco.editor.createModel(toLF(input.original), language);
    const modified = monaco.editor.createModel(toLF(input.modified), language);
    const viewModel = l.editor.createViewModel({ original, modified });
    l.editor.setModel(viewModel);
    l.models = [original, modified];
    l.viewModel = viewModel;
    release(oldViewModel, old);
    const key = input.key;
    const sub = l.editor.onDidUpdateDiff(() => {
      if (live.current !== l || l.generation !== generation) return;
      const changes = l.editor.getLineChanges() ?? [];
      devDiff.key = key;
      devDiff.at = performance.now();
      devDiff.changes = changes.length;
      callbacks.current.onDiff?.({ key, changes, quitEarly: quitEarly(l.editor) });
    });
    return () => sub.dispose();
  }, [ready, input]);

  return <div ref={host} className="absolute inset-0 overflow-hidden" data-testid="diff-editor" />;
}
