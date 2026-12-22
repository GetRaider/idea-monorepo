import { LATEST_DAY_END_MINUTE } from "@repo/api/todex";
import type {
  RescaleChange,
  RescalePreview,
  TimeFormat,
} from "@repo/api/todex";

import { formatMinuteOfDay } from "../../lib/time-format";
import { NEUTRAL_BLOCK_COLOR, type CalendarBlock } from "./calendar-blocks";
import { formatDuration } from "./time-distribution-helpers";

const MINUTE = 60_000;

/**
 * Ghost blocks where a rescale would put each changed event, plus the keys
 * of the grid blocks it would change. `colors` maps a block key to its color.
 */
export function rescaleOverlay(
  preview: RescalePreview,
  colors: Map<string, string>,
): { ghosts: CalendarBlock[]; changedKeys: Set<string> } {
  const dayStart = new Date(preview.dayStart).getTime();
  const at = (minutes: number) => new Date(dayStart + minutes * MINUTE);
  const ghosts = preview.changes.flatMap((change) => {
    if (change.kind === "dropped") return [];
    const source = preview.blocks.find((block) => block.key === change.key);
    const targets = change.kind === "split" ? change.to : [change.to];
    return targets.map(
      (target, index): CalendarBlock => ({
        key: `rescale:${change.key}:${index}`,
        kind: "rescale",
        lane: "planned",
        eventId: null,
        taskId: null,
        slotId: null,
        sessionId: null,
        title: source?.title ?? "Event",
        description: "",
        start: at(target.start),
        end: at(target.end),
        allDay: false,
        color: colors.get(change.key) ?? NEUTRAL_BLOCK_COLOR,
        rsvpStatus: null,
        originalStart: null,
        readOnly: true,
        series: false,
        seriesEventId: null,
        spaceId: source?.spaceId ?? null,
        autoscale: null,
      }),
    );
  });
  return {
    ghosts,
    changedKeys: new Set(preview.changes.map((change) => change.key)),
  };
}

/** One line per change, e.g. "Moves 10:30–15:00 → 11:30–16:00". */
export function describeChange(
  change: RescaleChange,
  preview: RescalePreview,
  timeFormat: TimeFormat,
) {
  const formatRange = (range: { start: number; end: number }) =>
    `${formatMinuteOfDay(range.start, timeFormat)}–${formatMinuteOfDay(range.end, timeFormat)}`;
  const title =
    preview.blocks.find((block) => block.key === change.key)?.title ?? "Event";
  const from = formatRange(change.from);
  if (change.kind === "dropped") return { title, detail: `Dropped (${from})` };
  if (change.kind === "split") {
    return {
      title,
      detail: `Splits ${from} → ${change.to.map(formatRange).join(", ")}`,
    };
  }
  return {
    title,
    detail: `${changeVerb(change)} ${from} → ${formatRange(change.to)}`,
  };
}

function changeVerb(
  change: Extract<RescaleChange, { kind: "moved" | "resized" }>,
) {
  if (change.kind === "moved") return "Moves";
  const before = change.from.end - change.from.start;
  const after = change.to.end - change.to.start;
  return after < before ? "Shrinks" : "Grows";
}

/** Why Apply can't run for this preview, or null when it can. */
export function applyBlockedReason(preview: RescalePreview) {
  if (preview.deficit) return "The day doesn't fit, so nothing can be applied.";
  if (preview.changes.length === 0) return "Nothing to change.";
  return null;
}

const GRID_MINUTES = 15;

/** Where the rescale really starts: now on the engine's 15-minute grid, or the day's start if later. */
export function rescaleWindowStart(preview: RescalePreview, now: Date) {
  const elapsed =
    (now.getTime() - new Date(preview.dayStart).getTime()) / 60_000;
  const nowOnGrid = Math.ceil(elapsed / GRID_MINUTES) * GRID_MINUTES;
  return Math.max(preview.window.start, nowOnGrid);
}

/** The day end that would cover the deficit, or null when the day fits. */
export function deficitEndMinute(preview: RescalePreview) {
  if (!preview.deficit) return null;
  return Math.min(
    preview.window.end + preview.deficit.minutes,
    LATEST_DAY_END_MINUTE,
  );
}

/** The small line under a Space in the panel: its allocation and any overrun. */
export function spaceRowNote(row: RescalePreview["perSpace"][number]) {
  if (row.allocated === 0) return "not allocated";
  const over = row.after - row.allocated;
  const allocated = `allocated ${formatDuration(row.allocated)}`;
  return over > 0 ? `${allocated} · ${formatDuration(over)} over` : allocated;
}
