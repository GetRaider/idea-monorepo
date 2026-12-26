"use client";

import { ButtonLink } from "@components/ui";

import { usePlannableHoursLabel } from "../calendar/calendar-day-bounds";
import { GoogleCalendarRows } from "./google-calendar-rows";
import {
  PreferenceSegments,
  PreferenceSelect,
  PreferenceSwitch,
} from "./preference-controls";
import {
  SettingsGroup,
  SettingsRow,
  settingsValueClassName,
} from "./settings.ui";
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
      </SettingsGroup>
      <SettingsGroup title="Google Calendar">
        <GoogleCalendarRows />
        <PreferenceSwitch
          preference="showBusy"
          label="Show busy time"
          description="Events that others organize. Off, the calendar shows only yours."
        />
        <TimeFormatRow />
      </SettingsGroup>
      {enabled ? <PlanningGroup /> : null}
    </>
  );
}

function PlanningGroup() {
  const hours = usePlannableHoursLabel();

  return (
    <SettingsGroup title="Planning">
      <SettingsRow
        label="Plannable hours"
        description="Today’s hours. Change them in Calendar → ⋯ → Plannable hours."
      >
        <span className={`${settingsValueClassName} tabular-nums`}>
          {hours}
        </span>
        <ButtonLink href="/calendar">Open Calendar</ButtonLink>
      </SettingsRow>
      <PreferenceSelect
        preference="eventMinutes"
        label="Default event length"
        description="For New and right-click in Calendar."
        options={[
          { value: 15, label: "15m" },
          { value: 30, label: "30m" },
          { value: 45, label: "45m" },
          { value: 60, label: "1h" },
        ]}
      />
      <PreferenceSegments
        preference="eventAutoscale"
        label="New events autoscale"
        description="Flexible blocks move when you rescale. Fixed never move."
        options={[
          { value: "flexible", label: "Flexible" },
          { value: "locked", label: "Fixed" },
        ]}
      />
    </SettingsGroup>
  );
}
