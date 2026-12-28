import { useEffect } from "react";
import { formatEstimation } from "@repo/api/todex";

import { toast } from "@lib/toast";

import type { FocusMode } from "./execution-time";
import { goalToAnnounce } from "./goal-reached";
import { playSessionSignal } from "./session-signal";

/** Tells once when the running session reaches its goal, on whatever page. */
export function useGoalAlert({
  ready,
  sessionId,
  mode,
  goalMinutes,
  elapsedSeconds,
}: UseGoalAlertInput) {
  const reached =
    ready && goalMinutes != null && elapsedSeconds >= goalMinutes * 60;

  useEffect(() => {
    if (!reached) return;
    const key = goalToAnnounce({
      sessionId,
      goalMinutes,
      elapsedSeconds,
      announcedKey: readAnnouncedKey(),
    });
    if (!key) return;
    writeAnnouncedKey(key);
    const goal = formatEstimation(goalMinutes ?? 0);
    toast.success(
      mode === "timer" ? `Time is up · ${goal}` : `Goal reached · ${goal}`,
    );
    playSessionSignal("goal");
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the second it was reached does not matter
  }, [reached, sessionId, goalMinutes]);
}

function readAnnouncedKey() {
  try {
    return localStorage.getItem(STORAGE_KEY) ?? memoryKey;
  } catch {
    return memoryKey;
  }
}

function writeAnnouncedKey(key: string) {
  memoryKey = key;
  try {
    localStorage.setItem(STORAGE_KEY, key);
  } catch {
    // Without storage it is remembered until the page reloads.
  }
}

const STORAGE_KEY = "todex.execution.announced-goal";
let memoryKey: string | null = null;

interface UseGoalAlertInput {
  /** False until the stored goal is read. */
  ready: boolean;
  sessionId: string | null;
  mode: FocusMode;
  goalMinutes: number | null;
  elapsedSeconds: number;
}
