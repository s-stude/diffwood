export function displayPath(path: string, home: string | null): string {
  if (!home) return path;
  const h = home.endsWith("/") ? home.slice(0, -1) : home;
  if (path === h) return "~";
  if (path.startsWith(h + "/")) return "~" + path.slice(h.length);
  return path;
}

// The last folder name and the folder that holds it ("~/a/b" → "b" and "~/a").
export function splitPath(path: string): { name: string; parent: string } {
  const trimmed = path.length > 1 ? path.replace(/\/+$/, "") : path;
  const at = trimmed.lastIndexOf("/");
  if (at < 0) return { name: trimmed, parent: "" };
  return { name: trimmed.slice(at + 1) || trimmed, parent: at === 0 ? "/" : trimmed.slice(0, at) };
}

// Cuts a long text in the middle, so its start and its end stay visible.
export function middleTruncate(text: string, max: number): string {
  const chars = [...text];
  if (chars.length <= max) return text;
  const keep = max - 1;
  const head = Math.ceil(keep / 2);
  return chars.slice(0, head).join("") + "…" + chars.slice(chars.length - (keep - head)).join("");
}
