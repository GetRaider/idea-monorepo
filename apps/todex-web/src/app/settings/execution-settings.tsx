"use client";

import { useId } from "react";
import Link from "next/link";
import { formatEstimation } from "@repo/api/todex";
import {
  buttonVariants,
  cn,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Switch,
} from "@repo/ui";

import { SegmentedControl } from "@components/segmented-control";

import {
  GOAL_PRESETS,
  sessionSwitches,
  useSessionPreferences,
} from "../execution/session-preferences";
import { SettingsGroup, SettingsRow } from "./settings.ui";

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
              className="h-[34px] w-[200px] rounded-lg border-[#26262b] bg-[#0b0b0d] text-[13px]"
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
          <Link
            href="/calendar/distribution"
            className={cn(buttonVariants({ size: "sm", variant: "outline" }))}
          >
            Time distribution
          </Link>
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
