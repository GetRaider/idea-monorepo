"use client";

import { Dialog } from "@components/ui";
import { KeyboardKeys, SHORTCUT_GROUPS } from "./shortcuts";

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
                    <KeyboardKeys keys={shortcut.keys} />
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
