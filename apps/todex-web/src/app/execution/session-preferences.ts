"use client";

import { useSyncExternalStore } from "react";

import type { FocusMode } from "./execution-time";

/** How sessions behave in this browser. */
export function useSessionPreferences() {
  const preferences = useSyncExternalStore(
    subscribe,
    readSessionPreferences,
    () => DEFAULT_SESSION_PREFERENCES,
  );
  return { preferences, setPreference };
}

export function readSessionPreferences(): SessionPreferences {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
  } catch {
    return cached;
  }
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cached = parsePreferences(raw);
  }
  return cached;
}

/** The on/off preferences this device can follow. */
export function sessionSwitches() {
  return SESSION_SWITCHES.filter(
    ({ key }) => key !== "vibration" || "vibrate" in navigator,
  );
}

function setPreference<Key extends keyof SessionPreferences>(
  key: Key,
  value: SessionPreferences[Key],
) {
  const next = { ...readSessionPreferences(), [key]: value };
  cached = next;
  try {
    const raw = JSON.stringify(next);
    localStorage.setItem(STORAGE_KEY, raw);
    cachedRaw = raw;
  } catch {
    // Without storage the choice lasts until the page reloads.
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/** Anything missing or unknown in what an older version stored gets its default. */
export function parsePreferences(raw: string | null): SessionPreferences {
  if (!raw) return DEFAULT_SESSION_PREFERENCES;
  try {
    const stored = JSON.parse(raw) as Partial<SessionPreferences> | null;
    return {
      focusOnStart: stored?.focusOnStart === true,
      sound: stored?.sound === true,
      vibration: stored?.vibration === true,
      clock:
        stored?.clock === "stopwatch"
          ? "stopwatch"
          : DEFAULT_SESSION_PREFERENCES.clock,
      goalMinutes:
        GOAL_PRESETS.find((minutes) => minutes === stored?.goalMinutes) ?? null,
    };
  } catch {
    return DEFAULT_SESSION_PREFERENCES;
  }
}

export const GOAL_PRESETS = [25, 50, 90];

const SESSION_SWITCHES = [
  { key: "focusOnStart", label: "Open focus mode on start", hint: undefined },
  {
    key: "sound",
    label: "Sound",
    hint: "A soft chime when a session starts, reaches its goal and ends",
  },
  { key: "vibration", label: "Vibration", hint: "On devices that support it" },
] as const;

const STORAGE_KEY = "todex.execution.preferences";
const DEFAULT_SESSION_PREFERENCES: SessionPreferences = {
  focusOnStart: false,
  sound: false,
  vibration: false,
  clock: "timer",
  goalMinutes: null,
};
const listeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cached = DEFAULT_SESSION_PREFERENCES;

export interface SessionPreferences {
  focusOnStart: boolean;
  sound: boolean;
  vibration: boolean;
  /** What a new session starts with. */
  clock: FocusMode;
  /** null: the sum of the estimates. */
  goalMinutes: number | null;
}
