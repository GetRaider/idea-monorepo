"use client";

import { Dialog } from "@repo/ui";

export function KeyboardShortcutsDialog({ onClose }: { onClose: () => void }) {
  return (
    <Dialog title="Keyboard shortcuts" onClose={onClose} maxWidth={420}>
      <dl className="flex flex-col gap-1">
        {SHORTCUTS.map((shortcut) => (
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
    </Dialog>
  );
}

const SHORTCUTS: Shortcut[] = [
  { keys: "⌘K", label: "Create" },
  { keys: "⌘F", label: "Search" },
  { keys: "⌘\\", label: "Toggle sidebar" },
  { keys: "⌘,", label: "Settings" },
];

interface Shortcut {
  keys: string;
  label: string;
}
