import * as monaco from "monaco-editor/editor";
import "monaco-editor/features/codicon/register";
import "monaco-editor/features/diffEditor/register";
import "monaco-editor/features/clipboard/register";
import "monaco-editor/features/find/register";
import "monaco-editor/languages/definitions/register.all";
import EditorWorker from "monaco-editor/editor/editor.worker?worker";

// Only the editor worker (the diff runs there); no language-service workers. Each Monarch
// tokenizer is its own lazy chunk.
export const workers = { created: 0, terminated: 0 };

self.MonacoEnvironment = {
  getWorker: () => {
    const worker = new EditorWorker();
    workers.created++;
    const terminate = worker.terminate.bind(worker);
    worker.terminate = () => {
      workers.terminated++;
      terminate();
    };
    return worker;
  },
};

export { monaco };
