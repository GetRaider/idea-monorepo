"use client";

import { useSyncExternalStore } from "react";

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

function parsePreferences(raw: string | null): SessionPreferences {
  if (!raw) return DEFAULT_SESSION_PREFERENCES;
  try {
    const stored = JSON.parse(raw) as Partial<SessionPreferences> | null;
    return {
      focusOnStart: stored?.focusOnStart === true,
      sound: stored?.sound === true,
      vibration: stored?.vibration === true,
    };
  } catch {
    return DEFAULT_SESSION_PREFERENCES;
  }
}

const STORAGE_KEY = "todex.execution.preferences";
const DEFAULT_SESSION_PREFERENCES: SessionPreferences = {
  focusOnStart: false,
  sound: false,
  vibration: false,
};
const listeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cached = DEFAULT_SESSION_PREFERENCES;

export interface SessionPreferences {
  focusOnStart: boolean;
  sound: boolean;
  vibration: boolean;
}
