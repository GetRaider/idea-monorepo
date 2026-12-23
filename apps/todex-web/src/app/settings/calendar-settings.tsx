"use client";

import Link from "next/link";
import { buttonVariants, cn } from "@repo/ui";

import { GoogleCalendarRows } from "./google-calendar-rows";
import { PreferenceSwitch } from "./preference-switch";
import { SettingsGroup, SettingsRow } from "./settings.ui";
import { TimeFormatRow } from "./time-format-control";
import { useCalendarEnabled } from "./use-calendar-enabled";

export function CalendarSettings() {
  const { enabled } = useCalendarEnabled();

  return (
    <>
      <SettingsGroup title="Calendar">
        <PreferenceSwitch
          preference="calendarEnabled"
          label="Show Calendar"
          description="Calendar in the sidebar, and the next block and the time of the day on Overview."
        />
        <TimeFormatRow />
      </SettingsGroup>
      <SettingsGroup title="Google Calendar">
        <GoogleCalendarRows />
      </SettingsGroup>
      {enabled ? (
        <SettingsGroup title="Planning">
          <SettingsRow
            label="Plannable hours"
            description="Change them in Calendar → ⋯ → Plannable hours."
          >
            <Link
              href="/calendar"
              className={cn(buttonVariants({ size: "sm", variant: "outline" }))}
            >
              Open Calendar
            </Link>
          </SettingsRow>
        </SettingsGroup>
      ) : null}
    </>
  );
}
