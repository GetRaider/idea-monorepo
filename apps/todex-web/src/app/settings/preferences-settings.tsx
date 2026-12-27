"use client";

import { useEffect, useState } from "react";

import { SegmentedControl } from "@components/segmented-control";
import { Button } from "@components/ui";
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
        note="They come while Todex is open in a tab. With browser notifications on, you see them in other tabs and apps too."
      >
        <BrowserNotificationsRow />
        <PreferenceSwitch
          preference="notifyBlockStart"
          label="Block starts"
          description="10 minutes before a calendar block, and when it starts."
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

function BrowserNotificationsRow() {
  const [permission, setPermission] = useState<NotificationPermission | null>(
    null,
  );

  useEffect(() => {
    if ("Notification" in window) setPermission(Notification.permission);
  }, []);

  if (!permission) return null;
  return (
    <SettingsRow
      label="Browser notifications"
      description={PERMISSION_TEXT[permission]}
    >
      {permission === "default" ? (
        <Button
          variant="secondary"
          onClick={async () =>
            setPermission(await Notification.requestPermission())
          }
        >
          Allow
        </Button>
      ) : null}
    </SettingsRow>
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

const PERMISSION_TEXT: Record<NotificationPermission, string> = {
  default: "Not allowed yet: reminders show only inside Todex.",
  granted: "Allowed in this browser.",
  denied: "Blocked. Allow them for Todex in the site settings of your browser.",
};

const THEME_OPTIONS = [
  { value: "dark", label: "Dark" },
  { value: "light", label: "Light", disabled: true },
  { value: "system", label: "System", disabled: true },
];
