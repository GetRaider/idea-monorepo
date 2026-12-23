import { SettingsGroup } from "./settings.ui";
import { TimeFormatRow } from "./time-format-control";

export function PreferencesSettings() {
  return (
    <SettingsGroup title="Date and time">
      <TimeFormatRow />
    </SettingsGroup>
  );
}
