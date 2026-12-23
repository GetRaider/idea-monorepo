"use client";

import { useId } from "react";
import { formatEstimation } from "@repo/api/todex";
import { Select, SelectValue } from "@repo/ui";

import {
  ButtonLink,
  SelectContent,
  SelectItem,
  SelectTrigger,
  Switch,
} from "@components/ui";
import { SegmentedControl } from "@components/segmented-control";

import {
  GOAL_PRESETS,
  sessionSwitches,
  useSessionPreferences,
} from "../execution/session-preferences";
import {
  SettingsGroup,
  SettingsRow,
  settingsControlClassName,
} from "./settings.ui";

export function ExecutionSettings() {
  const { preferences, setPreference } = useSessionPreferences();
  const id = useId();

  return (
    <>
      <SettingsGroup title="Sessions" note="Saved in this browser.">
        <SettingsRow label="Default clock">
          <SegmentedControl
            label="Default clock"
            value={preferences.clock}
            options={CLOCK_OPTIONS}
            onChange={(clock) => setPreference("clock", clock)}
          />
        </SettingsRow>
        <SettingsRow label="Default goal" labelFor={`${id}-goal`}>
          <Select
            value={`${preferences.goalMinutes ?? ESTIMATE_GOAL}`}
            onValueChange={(value) =>
              setPreference(
                "goalMinutes",
                value === ESTIMATE_GOAL ? null : Number(value),
              )
            }
          >
            <SelectTrigger
              id={`${id}-goal`}
              className={settingsControlClassName}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ESTIMATE_GOAL}>Sum of estimates</SelectItem>
              {GOAL_PRESETS.map((minutes) => (
                <SelectItem key={minutes} value={`${minutes}`}>
                  {formatEstimation(minutes)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </SettingsRow>
        {sessionSwitches().map(({ key, label, hint }) => (
          <SettingsRow
            key={key}
            label={label}
            labelFor={`${id}-${key}`}
            description={hint}
          >
            <Switch
              id={`${id}-${key}`}
              checked={preferences[key]}
              onCheckedChange={(enabled) => setPreference(key, enabled)}
            />
          </SettingsRow>
        ))}
      </SettingsGroup>
      <SettingsGroup title="Capacity">
        <SettingsRow
          label="Daily capacity"
          description="Hours per weekday, per Space. Execution and Overview compare plans against it."
        >
          <ButtonLink href="/calendar/distribution">
            Time distribution
          </ButtonLink>
        </SettingsRow>
      </SettingsGroup>
    </>
  );
}

const ESTIMATE_GOAL = "estimate";

const CLOCK_OPTIONS = [
  { value: "stopwatch", label: "Stopwatch" },
  { value: "timer", label: "Timer" },
] as const satisfies { value: string; label: string }[];
