// The one list of keys the "Keyboard Shortcuts" panel shows (docs/plans/completed/m6-desktop.md, Design →
// Shortcuts). `shortcuts.test.ts` compares it with the menu spec and the page key handlers.
export type ShortcutRow = { keys: string; label: string };
export type ShortcutGroup = { title: string; rows: ShortcutRow[] };

export const SHORTCUT_GROUPS: ShortcutGroup[] = [
  {
    title: "App",
    rows: [
      { keys: "⌘O", label: "Open a repository" },
      { keys: "⌘R", label: "Refresh the history" },
      { keys: "⌘W", label: "Close the commit tab" },
      { keys: "⇧⌘W", label: "Close the window" },
      { keys: "⌘1…9", label: "Go to History (⌘1) or a commit tab" },
      { keys: "⌘/", label: "Show or hide this list" },
    ],
  },
  {
    title: "History",
    rows: [
      { keys: "↑ ↓", label: "Move the selection" },
      { keys: "⇧↑ ⇧↓", label: "Select a range of commits (or ⇧-click)" },
      { keys: "Page Up / Page Down", label: "Move by one page" },
      { keys: "Home / End", label: "First or last loaded commit" },
      { keys: "Enter", label: "Open the commit or the range in a tab" },
      { keys: "Esc", label: "Close the details or a menu" },
    ],
  },
  {
    title: "Commit tab",
    rows: [
      { keys: "↑ ↓", label: "Previous or next file" },
      { keys: "⌥↑ ⌥↓", label: "Previous or next change" },
    ],
  },
];
