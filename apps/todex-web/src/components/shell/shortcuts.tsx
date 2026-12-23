export function KeyboardKeys({ keys }: { keys: string }) {
  return (
    <kbd className="whitespace-nowrap rounded-md border border-border px-1.5 py-0.5 font-sans text-xs text-foreground">
      {keys}
    </kbd>
  );
}

export const SHORTCUT_GROUPS: ShortcutGroup[] = [
  {
    title: "Everywhere",
    shortcuts: [
      { keys: "⌘K", label: "Create" },
      { keys: "⌘F", label: "Search" },
      { keys: "⌘\\", label: "Toggle sidebar" },
      { keys: "⌘,", label: "Settings" },
    ],
  },
  {
    title: "Tasks",
    shortcuts: [
      { keys: "J / K", label: "Move down / up" },
      { keys: "Enter", label: "Open" },
      { keys: "E", label: "Rename" },
      { keys: "X", label: "Select" },
      { keys: "⌘ Click", label: "Add to selection" },
      { keys: "Esc", label: "Close the task, then clear the selection" },
    ],
  },
];

interface Shortcut {
  keys: string;
  label: string;
}

interface ShortcutGroup {
  title: string;
  shortcuts: Shortcut[];
}
