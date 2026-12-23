"use client";

import { SegmentedControl } from "@components/segmented-control";
import { toast } from "@lib/toast";

import {
  PreferenceSegments,
  PreferenceSelect,
  PreferenceSwitch,
} from "./preference-controls";
import { SettingsGroup, SettingsRow } from "./settings.ui";
import { TimeFormatRow } from "./time-format-control";

export function PreferencesSettings() {
  return (
    <>
      <SettingsGroup title="Appearance">
        <SettingsRow
          label="Theme"
          description="Todex is dark for now. Light and System come later."
        >
          <SegmentedControl
            label="Theme"
            value="dark"
            options={THEME_OPTIONS}
            onChange={() => undefined}
          />
        </SettingsRow>
      </SettingsGroup>
      <SettingsGroup title="Date and time">
        <PreferenceSegments
          preference="weekStart"
          label="Week starts on"
          description="Used by the calendar, counters and Time distribution."
          options={[
            { value: "monday", label: "Monday" },
            { value: "sunday", label: "Sunday" },
          ]}
        />
        <TimeFormatRow />
      </SettingsGroup>
      <SettingsGroup title="Navigation">
        <PreferenceSelect
          preference="startPage"
          label="Start page"
          description="Opens when you launch Todex."
          options={[
            { value: "overview", label: "Overview" },
            { value: "execution", label: "Execution" },
            { value: "calendar", label: "Calendar" },
          ]}
        />
      </SettingsGroup>
      <SettingsGroup
        title="Notifications"
        note="Your browser shows them while Todex is open in a tab."
      >
        <PreferenceSwitch
          preference="notifyBlockStart"
          label="Block starts"
          description="Reminds you when a calendar block starts."
          onTurnOn={allowNotifications}
        />
        <PreferenceSwitch
          preference="notifyCounters"
          label="Counters reminder"
          description="At 21:00 if today’s counters are not marked."
          onTurnOn={allowNotifications}
        />
      </SettingsGroup>
    </>
  );
}

async function allowNotifications(): Promise<boolean> {
  if (!("Notification" in window)) {
    toast.error("This browser has no notifications");
    return false;
  }
  if ((await Notification.requestPermission()) === "granted") return true;
  toast.error("Allow notifications for Todex in your browser first");
  return false;
}

const THEME_OPTIONS = [
  { value: "dark", label: "Dark" },
  { value: "light", label: "Light", disabled: true },
  { value: "system", label: "System", disabled: true },
];
