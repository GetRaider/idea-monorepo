/**
 * The key to announce now, or null. A key stands for one session and one goal, so
 * extending the goal announces it again.
 */
export function goalToAnnounce({
  sessionId,
  goalMinutes,
  elapsedSeconds,
  announcedKey,
}: GoalToAnnounceInput) {
  if (!sessionId || !goalMinutes) return null;
  if (elapsedSeconds < goalMinutes * 60) return null;
  const key = `${sessionId}:${goalMinutes}`;
  return key === announcedKey ? null : key;
}

interface GoalToAnnounceInput {
  sessionId: string | null;
  goalMinutes: number | null;
  elapsedSeconds: number;
  /** What this browser announced last. */
  announcedKey: string | null;
}
