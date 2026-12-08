import type { editor as MonacoEditor } from "monaco-editor/editor";
import type { Loaded } from "./monaco";

// The last diff that Monaco finished, for the dev modes (measurements only; plain writes).
export const devDiff = {
  key: null as string | null,
  at: 0,
  changes: 0,
  loaded: null as Loaded | null,
  editor: null as MonacoEditor.IStandaloneDiffEditor | null,
  restoredKey: null as string | null,
  restoredAt: 0,
  step: null as ((delta: 1 | -1) => void) | null,
};
