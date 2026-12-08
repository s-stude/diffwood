import type { editor as MonacoEditor } from "monaco-editor/editor";

// Diff editor options (docs/plans/completed/m5a-diff.md, Design → Monaco wrapper).
export const DIFF_OPTIONS: MonacoEditor.IStandaloneDiffEditorConstructionOptions = {
  readOnly: true,
  originalEditable: false,
  useInlineViewWhenSpaceIsLimited: false,
  ignoreTrimWhitespace: false,
  renderIndicators: true,
  renderMarginRevertIcon: false,
  hideUnchangedRegions: { enabled: true, contextLineCount: 3 },
  diffAlgorithm: "advanced",
  maxComputationTime: 5000,
  minimap: { enabled: false },
  scrollBeyondLastLine: false,
  automaticLayout: true,
  fontFamily: '"JetBrains Mono", ui-monospace, Menlo, monospace',
  fontSize: 12,
  theme: "vs",
};

// Monaco 0.58.0 adds one overlay widget per hidden region and re-scans all widgets on each add, so
// the frame that shows the diff grows with the square of the change count (docs/plans/completed/m5b-tabs.md,
// Decisions, Task 6). Above this count the unchanged regions stay shown.
export const FOLD_MAX_CHANGES = 1000;
