"use client";

import { Dialog } from "@repo/ui";

export function KeyboardShortcutsDialog({ onClose }: { onClose: () => void }) {
  return (
    <Dialog title="Keyboard shortcuts" onClose={onClose} maxWidth={420}>
      <div className="flex flex-col gap-4">
        {SHORTCUT_GROUPS.map((group) => (
          <section key={group.title}>
            <h3 className="mb-1 text-xs font-medium text-muted-foreground">
              {group.title}
            </h3>
            <dl className="flex flex-col gap-1">
              {group.shortcuts.map((shortcut) => (
                <div
                  key={shortcut.keys}
                  className="flex h-9 items-center justify-between gap-4 text-sm"
                >
                  <dt className="text-muted-foreground">{shortcut.label}</dt>
                  <dd>
                    <kbd className="rounded-md border border-border px-1.5 py-0.5 font-sans text-xs text-foreground">
                      {shortcut.keys}
                    </kbd>
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </Dialog>
  );
}

const SHORTCUT_GROUPS: ShortcutGroup[] = [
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
