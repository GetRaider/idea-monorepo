import { PreferenceSwitch } from "./preference-switch";
import {
  SettingsGroup,
  SettingsRow,
  settingsValueClassName,
} from "./settings.ui";

export function CountersSettings() {
  return (
    <SettingsGroup title="Counters">
      <PreferenceSwitch
        preference="countersEnabled"
        label="Show Counters"
        description="Counters in the sidebar, on Overview and in each Space."
      />
      <SettingsRow
        label="A day passes when"
        description="With several times a day."
      >
        <span className={settingsValueClassName}>All times pass</span>
      </SettingsRow>
    </SettingsGroup>
  );
}
