"use client";

import { useId } from "react";
import type { UserPreferences } from "@repo/api/todex";
import { Select, SelectValue } from "@repo/ui";

import { SegmentedControl } from "@components/segmented-control";
import {
  SelectContent,
  SelectItem,
  SelectTrigger,
  Switch,
} from "@components/ui";

import { SettingsRow, settingsControlClassName } from "./settings.ui";
import { usePreference } from "./use-preference";

export function PreferenceSwitch({
  preference,
  label,
  description,
  onTurnOn,
}: PreferenceSwitchProps) {
  const id = useId();
  const { value, isDisabled, change } = usePreference(preference);

  return (
    <SettingsRow label={label} labelFor={id} description={description}>
      <Switch
        id={id}
        checked={value}
        disabled={isDisabled}
        onCheckedChange={async (enabled) => {
          if (enabled && onTurnOn && !(await onTurnOn())) return;
          change(enabled);
        }}
      />
    </SettingsRow>
  );
}

export function PreferenceSegments<Key extends TextPreference>({
  preference,
  label,
  description,
  options,
}: PreferenceOptionsProps<Key>) {
  const { value, isDisabled, change } = usePreference(preference);

  return (
    <SettingsRow label={label} description={description}>
      <SegmentedControl
        label={label}
        options={options}
        value={value}
        disabled={isDisabled}
        onChange={change}
      />
    </SettingsRow>
  );
}

export function PreferenceSelect<Key extends TextPreference | "eventMinutes">({
  preference,
  label,
  description,
  options,
}: PreferenceOptionsProps<Key>) {
  const id = useId();
  const { value, isDisabled, change } = usePreference(preference);

  return (
    <SettingsRow label={label} labelFor={id} description={description}>
      <Select
        value={`${value}`}
        disabled={isDisabled}
        onValueChange={(next) => {
          const option = options.find((item) => `${item.value}` === next);
          if (option) change(option.value);
        }}
      >
        <SelectTrigger id={id} className={settingsControlClassName}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value} value={`${option.value}`}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </SettingsRow>
  );
}

type PreferenceOfType<Value> = {
  [Key in keyof UserPreferences]: UserPreferences[Key] extends Value
    ? Key
    : never;
}[keyof UserPreferences];

type TextPreference = PreferenceOfType<string>;

interface PreferenceSwitchProps {
  preference: PreferenceOfType<boolean>;
  label: string;
  description?: string;
  /** Runs before it turns on; false keeps it off. */
  onTurnOn?: () => Promise<boolean>;
}

interface PreferenceOptionsProps<Key extends keyof UserPreferences> {
  preference: Key;
  label: string;
  description?: string;
  options: { value: UserPreferences[Key]; label: string }[];
}
