// The lazy Monaco loader (docs/plans/completed/m5a-diff.md, Design → Monaco wrapper; ADR-004). The first
// commit tab loads the chunk; the main bundle does not hold Monaco.
export type MonacoApi = typeof import("monaco-editor/editor");

export type Loaded = {
  monaco: MonacoApi;
  workers: { created: number; terminated: number };
};

let loading: Promise<Loaded> | null = null;

export function loadMonaco(): Promise<Loaded> {
  if (!loading) {
    loading = import("./monacoSetup").then((m) => ({ monaco: m.monaco, workers: m.workers }));
    loading.catch(() => {
      loading = null;
    });
  }
  return loading;
}

type Language = { id: string; extensions?: string[]; filenames?: string[] };

// The language of a file by its name: an exact file name first, then the longest extension;
// else plain text.
export function languageFor(languages: readonly Language[], path: string): string {
  const name = path.slice(path.lastIndexOf("/") + 1);
  const lower = name.toLowerCase();
  let best = "plaintext";
  let bestLength = 0;
  for (const l of languages) {
    if (l.filenames?.some((f) => f === name || f.toLowerCase() === lower)) return l.id;
    for (const ext of l.extensions ?? []) {
      const e = ext.toLowerCase();
      if (e.length > bestLength && lower.endsWith(e)) {
        best = l.id;
        bestLength = e.length;
      }
    }
  }
  return best;
}
