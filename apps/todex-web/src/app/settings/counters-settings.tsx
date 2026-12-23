import { PreferenceSelect, PreferenceSwitch } from "./preference-controls";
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
        description="Counters in the sidebar and in each Space."
      />
      <PreferenceSwitch
        preference="countersOnOverview"
        label="Show on Overview"
        description="Today’s counters appear on Overview."
      />
      <PreferenceSelect
        preference="counterSkip"
        label="Skipped days"
        description="How a skip affects the average progress."
        options={[
          { value: "neutral", label: "Neutral, not counted" },
          { value: "failed", label: "Counts as a fail" },
        ]}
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
