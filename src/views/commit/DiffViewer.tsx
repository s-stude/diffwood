import { useEffect, useRef, useState } from "react";
import type { editor as MonacoEditor } from "monaco-editor/editor";
import type { DiffMode } from "../../app/tabs";
import { languageFor, loadMonaco, type Loaded } from "../../diff/monaco";
import { devDiff } from "../../diff/devDiff";
import { DIFF_OPTIONS, FOLD_MAX_CHANGES } from "../../diff/options";
import { toLF } from "../../services/diffText";

// `owner` is the commit tab the pair belongs to (docs/plans/completed/m5b-tabs.md, Design → Shared editor).
export type DiffInput = {
  key: string;
  owner: string;
  path: string;
  original: string;
  modified: string;
};

export type LineChange = {
  originalStartLineNumber: number;
  originalEndLineNumber: number;
  modifiedStartLineNumber: number;
  modifiedEndLineNumber: number;
};

export type DiffResult = { key: string; changes: LineChange[]; quitEarly: boolean };

export type SavedViewState = { key: string; state: unknown; change: number | null };

// Where the viewer keeps the view of each tab: `get` gives the saved view of a tab, `save`
// stores one (the owner decides whether it still applies).
export type ViewStore = {
  get: (owner: string) => SavedViewState | null;
  save: (owner: string, view: SavedViewState) => void;
};

export type Restored = { owner: string; key: string; change: number | null };

type Props = {
  input: DiffInput | null;
  sides?: { old: boolean; new: boolean } | null;
  mode: DiffMode;
  wrap?: boolean;
  shown?: boolean;
  views?: ViewStore;
  change?: () => number | null;
  onDiff?: (result: DiffResult) => void;
  onEditor?: (editor: MonacoEditor.IStandaloneDiffEditor | null) => void;
  onRestored?: (restored: Restored) => void;
};

type Pair = {
  owner: string;
  key: string;
  generation: number;
  restore: SavedViewState | null;
  frame: number | null;
  diffed: boolean;
  sub: { dispose: () => void } | null;
};

type Live = {
  loaded: Loaded;
  editor: MonacoEditor.IStandaloneDiffEditor;
  models: MonacoEditor.ITextModel[];
  viewModel: MonacoEditor.IDiffEditorViewModel | null;
  generation: number;
  pair: Pair | null;
  folded: boolean;
};

const folding = (enabled: boolean) => ({
  hideUnchangedRegions: { ...DIFF_OPTIONS.hideUnchangedRegions, enabled },
});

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

// One Monaco diff editor while at least one commit tab is open, shared by all tabs. Each file gets
// two new models (LF text, language by file name) in a view model of ours; the old view model and
// pair are disposed after `setModel`. Before a pair is replaced or released, and when the commit
// view is hidden, its view state is saved into the pair's owner tab, unless the pair's restore is
// still pending. A new pair whose key equals the owner's saved view is restored in order C: the
// diff editor state after the first diff, then both editor states again in the next frame, after a
// re-check (docs/plans/completed/m5b-tabs.md, Research), then the horizontal scroll once more. Unmount disposes the editor, the view model and the
// models; a load that ends after the unmount creates nothing. Unchanged regions are hidden only
// after the first diff of a pair, and only up to FOLD_MAX_CHANGES changes; a new pair starts with
// them shown, so no region of the old pair is folded again (docs/plans/completed/m5b-tabs.md, Decisions).
export default function DiffViewer({
  input,
  sides = null,
  mode,
  wrap = false,
  shown = true,
  views,
  change,
  onDiff,
  onEditor,
  onRestored,
}: Props) {
  const host = useRef<HTMLDivElement>(null);
  const live = useRef<Live | null>(null);
  const [ready, setReady] = useState(false);
  const callbacks = useRef({ onDiff, onEditor, onRestored, views, change });
  useEffect(() => {
    callbacks.current = { onDiff, onEditor, onRestored, views, change };
  });

  useEffect(() => {
    let mounted = true;
    void loadMonaco().then((loaded) => {
      if (!mounted || !host.current) return;
      devDiff.loaded = loaded;
      const editor = loaded.monaco.editor.createDiffEditor(host.current, {
        ...DIFF_OPTIONS,
        ...folding(false),
      });
      live.current = {
        loaded,
        editor,
        models: [],
        viewModel: null,
        generation: 0,
        pair: null,
        folded: false,
      };
      devDiff.editor = editor;
      callbacks.current.onEditor?.(editor);
      setReady(true);
    });
    return () => {
      mounted = false;
      const l = live.current;
      live.current = null;
      if (!l) return;
      if (devDiff.editor === l.editor) devDiff.editor = null;
      drop(l.pair);
      callbacks.current.onEditor?.(null);
      l.editor.setModel(null);
      l.editor.dispose();
      release(l.viewModel, l.models);
    };
  }, []);

  // Inline mode sets `wordWrapOverride2: "off"` on the hidden original side, and side by side mode
  // does not clear it (Monaco 0.58.0 `diffEditorEditors.js`), so the original side would not wrap
  // again; "inherit" clears it.
  useEffect(() => {
    live.current?.editor.updateOptions({
      renderSideBySide: mode === "split",
      wordWrapOverride2: "inherit",
    });
  }, [ready, mode]);

  // `diffWordWrap` applies to both sides (Monaco 0.58.0 `diffEditorEditors.js`).
  useEffect(() => {
    live.current?.editor.updateOptions({ diffWordWrap: wrap ? "on" : "off" });
  }, [ready, wrap]);

  useEffect(() => {
    const l = live.current;
    if (!ready || !l || shown) return;
    save(l, callbacks.current);
  }, [ready, shown]);

  useEffect(() => {
    const l = live.current;
    if (!ready || !l) return;
    if (input && l.pair && l.pair.owner === input.owner && l.pair.key === input.key) return;
    save(l, callbacks.current);
    drop(l.pair);
    l.pair = null;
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
    if (l.folded) {
      l.editor.updateOptions(folding(false));
      l.folded = false;
    }
    l.models = [original, modified];
    l.viewModel = viewModel;
    release(oldViewModel, old);
    const saved = callbacks.current.views?.get(input.owner) ?? null;
    const pair: Pair = {
      owner: input.owner,
      key: input.key,
      generation,
      restore: saved && saved.key === input.key ? saved : null,
      frame: null,
      diffed: false,
      sub: null,
    };
    l.pair = pair;
    const current = () => live.current === l && l.pair === pair && l.generation === generation;
    pair.sub = l.editor.onDidUpdateDiff(() => {
      if (!current()) return;
      const changes = l.editor.getLineChanges() ?? [];
      devDiff.key = pair.key;
      devDiff.at = performance.now();
      devDiff.changes = changes.length;
      callbacks.current.onDiff?.({ key: pair.key, changes, quitEarly: quitEarly(l.editor) });
      if (pair.diffed) return;
      pair.diffed = true;
      if (changes.length <= FOLD_MAX_CHANGES) {
        l.editor.updateOptions(folding(true));
        l.folded = true;
      }
      const view = pair.restore;
      if (!view) return;
      const state = view.state as MonacoEditor.IDiffEditorViewState;
      l.editor.restoreViewState(state);
      pair.frame = requestAnimationFrame(() => {
        pair.frame = null;
        if (!current()) return;
        const sides = [
          [l.editor.getOriginalEditor(), state.original],
          [l.editor.getModifiedEditor(), state.modified],
        ] as const;
        for (const [e, s] of sides) e.restoreViewState(s);
        // Monaco applies a restored horizontal scroll at its next render and limits it to the
        // widest rendered line, so a file whose lines are view zones (a deleted file in inline
        // mode) comes back at 0; the next frame sets it again (docs/plans/completed/backlog-cleanup.md, Task 9).
        pair.frame = requestAnimationFrame(() => {
          pair.frame = null;
          if (!current()) return;
          for (const [e, s] of sides) {
            const left = s?.viewState?.scrollLeft ?? 0;
            if (e.getScrollLeft() < left) e.setScrollLeft(left);
          }
          pair.restore = null;
          devDiff.restoredKey = pair.key;
          devDiff.restoredAt = performance.now();
          callbacks.current.onRestored?.({ owner: pair.owner, key: pair.key, change: view.change });
        });
      });
    });
  }, [ready, input]);

  // An added (no old side) or deleted (no new side) file: the empty side has no red or green
  // fill in side by side mode (rules in app.css).
  const empty = `${sides && !sides.old ? " gv-no-old" : ""}${sides && !sides.new ? " gv-no-new" : ""}`;
  return (
    <div
      ref={host}
      className={`absolute inset-0 overflow-hidden${empty}`}
      data-testid="diff-editor"
    />
  );
}

type SaveCallbacks = { views?: ViewStore; change?: () => number | null };

// Saves the shown pair's view into its owner; nothing while its restore is pending (the owner
// keeps its last valid snapshot).
function save(l: Live, cb: SaveCallbacks) {
  const pair = l.pair;
  if (!pair || pair.restore || !cb.views) return;
  const state = l.editor.saveViewState();
  if (state) cb.views.save(pair.owner, { key: pair.key, state, change: cb.change?.() ?? null });
}

function drop(pair: Pair | null) {
  if (!pair) return;
  if (pair.frame !== null) cancelAnimationFrame(pair.frame);
  pair.frame = null;
  pair.sub?.dispose();
}
