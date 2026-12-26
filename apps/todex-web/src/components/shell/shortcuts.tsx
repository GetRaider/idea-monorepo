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
      { keys: "⌘K", label: "Create task, event, doc, goal or epic" },
      { keys: "⌘F", label: "Search" },
      { keys: "⌘J", label: "Todex AI" },
      { keys: "Esc", label: "Close a menu, popover or panel" },
      { keys: "⌘\\", label: "Collapse or expand the sidebar" },
      { keys: "⌘,", label: "Settings" },
    ],
  },
  {
    title: "Lists",
    shortcuts: [
      { keys: "↓ / ↑", label: "Move down / up, also J / K" },
      { keys: "⇧↓ / ⇧↑", label: "Select several" },
      { keys: "X", label: "Select" },
      { keys: "E", label: "Rename" },
      { keys: "Enter", label: "Open" },
      { keys: "⇧Enter", label: "Add a subtask" },
      { keys: "Double-click", label: "Rename a task" },
      { keys: "⌘ Click", label: "Add to selection" },
    ],
  },
  {
    title: "Calendar",
    shortcuts: [
      { keys: "Drag empty time", label: "Select time for a new task or event" },
      { keys: "Drag a block", label: "Move it in 15-minute steps" },
      { keys: "Right-click", label: "Event, task and slot menus" },
      { keys: "1–7", label: "Number of days" },
      { keys: "⇧N", label: "Select the previous block" },
      { keys: "⌘C / ⌘X / ⌘V", label: "Copy, cut and paste blocks" },
      { keys: "⌘D", label: "Duplicate" },
      { keys: "⌘L", label: "Copy a link" },
      { keys: "⌘⌫", label: "Delete" },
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
