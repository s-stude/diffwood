import { devKeyLog, devLog } from "../services/git";

// GITVIEW_KEYLOG=1 (debug and dev-options builds; docs/plans/completed/m5b-tabs.md, Design → ⌥↑ / ⌥↓): each
// keydown the commit view's window capture handler sees goes to stderr with its target, the
// default-prevented flag before and after the handler, and the handler's decision.
export const keyLog = { on: false, write: devLog as (line: string) => void };

export function startKeyLog(): Promise<void> {
  return devKeyLog().then((on) => {
    keyLog.on = on;
    if (on) keyLog.write("key log on");
  });
}

function describeTarget(t: EventTarget | null): string {
  if (!(t instanceof Element)) return String(t);
  const cls = typeof t.className === "string" ? t.className.split(/\s+/).slice(0, 3).join(".") : "";
  const inEditor = t.closest(".monaco-editor") !== null;
  return `${t.tagName.toLowerCase()}${cls ? "." + cls : ""}${inEditor ? " (in .monaco-editor)" : ""}`;
}

export function logKey(e: KeyboardEvent, before: boolean, decision: string) {
  if (!keyLog.on) return;
  const mods = [e.metaKey && "⌘", e.ctrlKey && "⌃", e.altKey && "⌥", e.shiftKey && "⇧"]
    .filter(Boolean)
    .join("");
  keyLog.write(
    `key: ${JSON.stringify(e.key)} code ${e.code} mods [${mods}] target ${describeTarget(e.target)}; ` +
      `defaultPrevented ${before} → ${e.defaultPrevented}; ${decision}`,
  );
}
