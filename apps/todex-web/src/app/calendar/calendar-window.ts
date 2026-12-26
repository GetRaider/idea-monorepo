const DAY_MS = 86_400_000;
const STEP_MS = 14 * DAY_MS;

/**
 * What to load for a shown range: at least two weeks on both sides, in fixed
 * steps, so moving by days or weeks mostly shows what is already here.
 */
export function loadWindow(range: CalendarRange): CalendarRange {
  const step = Math.floor(Date.parse(range.from) / STEP_MS);
  const lastStep = Math.ceil(Date.parse(range.to) / STEP_MS);
  return {
    from: new Date((step - 1) * STEP_MS).toISOString(),
    to: new Date((lastStep + 1) * STEP_MS).toISOString(),
  };
}

export function covers(window: CalendarRange, range: CalendarRange) {
  return (
    Date.parse(window.from) <= Date.parse(range.from) &&
    Date.parse(window.to) >= Date.parse(range.to)
  );
}

export interface CalendarRange {
  from: string;
  to: string;
}
