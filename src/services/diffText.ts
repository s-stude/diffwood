// Text helpers of the diff view (docs/plans/m5a-diff.md, Design → Commit view).

// Monaco picks one EOL per model by majority, so both sides go in as LF.
export function toLF(text: string): string {
  return text.replace(/\r\n?/g, "\n");
}

export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
