/** Where copied or cut blocks land: the earliest at the anchor, the rest keep their offsets. */
export function pasteTargets<T extends { start: Date; end: Date }>(
  blocks: readonly T[],
  anchor: Date,
) {
  if (blocks.length === 0) return [];
  const earliest = Math.min(...blocks.map((block) => block.start.getTime()));
  const shift = anchor.getTime() - earliest;
  return blocks.map((block) => ({
    block,
    start: new Date(block.start.getTime() + shift),
    end: new Date(block.end.getTime() + shift),
  }));
}

/**
 * The time under a point in the grid: a column's `data-date`, a 30-minute slot's
 * `data-time`, and how far down that slot the point is (0–1) for the 15-minute half.
 */
export function dateFromSlot(date: string, time: string, fraction: number) {
  const [year = 0, month = 1, day = 1] = date.split("-").map(Number);
  const [hour = 0, minute = 0] = time.split(":").map(Number);
  return new Date(year, month - 1, day, hour, minute + (fraction >= 0.5 ? 15 : 0));
}

/** The time under a screen point in a time grid, or null off the hour slots. */
export function dateAtPoint(x: number, y: number) {
  const elements = document.elementsFromPoint(x, y);
  const column = elements.find((el) => el.matches(".fc-timegrid-col[data-date]"));
  const lane = elements.find((el) => el.matches(".fc-timegrid-slot-lane[data-time]"));
  if (!(column instanceof HTMLElement) || !(lane instanceof HTMLElement)) return null;
  const rect = lane.getBoundingClientRect();
  const fraction = rect.height > 0 ? (y - rect.top) / rect.height : 0;
  return dateFromSlot(column.dataset.date ?? "", lane.dataset.time ?? "", fraction);
}
