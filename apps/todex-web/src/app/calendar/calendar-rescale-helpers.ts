import type { RescaleChange, RescalePreview } from "@repo/api/todex";

import { NEUTRAL_BLOCK_COLOR, type CalendarBlock } from "./calendar-blocks";
import { formatClock } from "./time-distribution-helpers";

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
export function describeChange(change: RescaleChange, preview: RescalePreview) {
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
  return { title, detail: `${changeVerb(change)} ${from} → ${formatRange(change.to)}` };
}

function changeVerb(change: Extract<RescaleChange, { kind: "moved" | "resized" }>) {
  if (change.kind === "moved") return "Moves";
  const before = change.from.end - change.from.start;
  const after = change.to.end - change.to.start;
  return after < before ? "Shrinks" : "Grows";
}

function formatRange(range: { start: number; end: number }) {
  return `${formatClock(range.start)}–${formatClock(range.end)}`;
}

/** Why Apply can't run for this preview, or null when it can. */
export function applyBlockedReason(preview: RescalePreview) {
  if (preview.deficit) return "The day doesn't fit, so nothing can be applied.";
  if (preview.changes.length === 0) return "Nothing to change.";
  return null;
}
