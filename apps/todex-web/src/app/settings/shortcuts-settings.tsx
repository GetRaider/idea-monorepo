import { KeyboardKeys, SHORTCUT_GROUPS } from "@components/shell";

import { SettingsGroup, SettingsRow } from "./settings.ui";

export function ShortcutsSettings() {
  return SHORTCUT_GROUPS.map((group) => (
    <SettingsGroup key={group.title} title={group.title}>
      {group.shortcuts.map((shortcut) => (
        <SettingsRow key={shortcut.keys} label={shortcut.label}>
          <KeyboardKeys keys={shortcut.keys} />
        </SettingsRow>
      ))}
    </SettingsGroup>
  ));
}
