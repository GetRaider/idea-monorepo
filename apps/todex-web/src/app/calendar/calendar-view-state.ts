import type { CalendarMode } from "./calendar-blocks";

export const HOUR_HEIGHTS = [36, 44, 52, 64, 80, 100] as const;
export const DEFAULT_HOUR_HEIGHT: HourHeight = 52;
export const DEFAULT_DAY_COUNT = 3;
export const WEEK_DAY_COUNT = 7;
export const MAX_DAY_COUNT = 14;
export const MAX_BOTH_DAY_COUNT = 2;
/** From this many days blocks show only their title. */
export const DENSE_DAY_COUNT = 8;

export const DEFAULT_VIEW_STATE: CalendarViewState = {
  mode: "planned",
  dayCount: DEFAULT_DAY_COUNT,
  dayCountBeforeBoth: null,
  customDayCount: DEFAULT_DAY_COUNT,
  hourHeight: DEFAULT_HOUR_HEIGHT,
  allDayCollapsed: false,
};

const STORAGE_KEYS = {
  mode: "todex.calendar.mode",
  dayCount: "todex.calendar.dayCount",
  dayCountBeforeBoth: "todex.calendar.dayCountBeforeBoth",
  customDayCount: "todex.calendar.customDayCount",
  hourHeight: "todex.calendar.hourHeight",
  allDayCollapsed: "todex.calendar.allDayCollapsed",
} as const satisfies Record<keyof CalendarViewState, string>;

/** FullCalendar views for 1 to 14 days, each starting on the day it is opened at. */
export const CALENDAR_VIEWS: Record<string, CalendarViewOptions> =
  Object.fromEntries(
    Array.from({ length: MAX_DAY_COUNT }, (_, index) => [
      calendarViewName(index + 1),
      {
        type: "timeGrid",
        duration: { days: index + 1 },
        dateAlignment: "day",
      },
    ]),
  );

export function calendarViewName(dayCount: number) {
  return `timeGridDays${dayCount}`;
}

export function clampDayCount(count: number, mode: CalendarMode = "planned") {
  const max = mode === "both" ? MAX_BOTH_DAY_COUNT : MAX_DAY_COUNT;
  return Math.min(Math.max(Math.trunc(count), 1), max);
}

export function withDayCount(
  state: CalendarViewState,
  count: number,
): CalendarViewState {
  const dayCount = clampDayCount(count, state.mode);
  if (state.mode === "both" && dayCount === state.dayCount) return state;
  return {
    ...state,
    dayCount,
    // A count picked in Both is a new choice, so the earlier one is dropped.
    dayCountBeforeBoth: null,
    customDayCount:
      state.mode !== "both" && isCustomDayCount(dayCount)
        ? dayCount
        : state.customDayCount,
  };
}

export function withMode(
  state: CalendarViewState,
  mode: CalendarMode,
): CalendarViewState {
  if (mode === state.mode) return state;
  if (mode === "both") {
    const capped = state.dayCount > MAX_BOTH_DAY_COUNT;
    return {
      ...state,
      mode,
      dayCount: capped ? MAX_BOTH_DAY_COUNT : state.dayCount,
      dayCountBeforeBoth: capped ? state.dayCount : null,
    };
  }
  return {
    ...state,
    mode,
    dayCount: state.dayCountBeforeBoth ?? state.dayCount,
    dayCountBeforeBoth: null,
  };
}

export function zoomedHourHeight(
  hourHeight: HourHeight,
  direction: 1 | -1,
): HourHeight {
  return (
    HOUR_HEIGHTS[HOUR_HEIGHTS.indexOf(hourHeight) + direction] ?? hourHeight
  );
}

export function readViewState(
  read: (key: string) => string | null,
): CalendarViewState {
  const storedMode = read(STORAGE_KEYS.mode);
  const dayCount = readDayCount(read(STORAGE_KEYS.dayCount));
  const customDayCount = readDayCount(read(STORAGE_KEYS.customDayCount));
  const storedHourHeight = Number(read(STORAGE_KEYS.hourHeight));
  const state = {
    ...withDayCount(DEFAULT_VIEW_STATE, dayCount ?? DEFAULT_DAY_COUNT),
    hourHeight:
      HOUR_HEIGHTS.find((height) => height === storedHourHeight) ??
      DEFAULT_HOUR_HEIGHT,
    allDayCollapsed: read(STORAGE_KEYS.allDayCollapsed) === "true",
  };
  if (customDayCount !== null && isCustomDayCount(customDayCount)) {
    state.customDayCount = customDayCount;
  }
  if (!isCalendarMode(storedMode)) return state;
  const withStoredMode = withMode(state, storedMode);
  if (storedMode !== "both") return withStoredMode;
  return {
    ...withStoredMode,
    dayCountBeforeBoth:
      readDayCount(read(STORAGE_KEYS.dayCountBeforeBoth)) ??
      withStoredMode.dayCountBeforeBoth,
  };
}

/** What to store for a state; `null` removes the key. */
export function viewStateEntries(
  state: CalendarViewState,
): [key: string, value: string | null][] {
  return [
    [STORAGE_KEYS.mode, state.mode],
    [STORAGE_KEYS.dayCount, String(state.dayCount)],
    [
      STORAGE_KEYS.dayCountBeforeBoth,
      state.dayCountBeforeBoth === null
        ? null
        : String(state.dayCountBeforeBoth),
    ],
    [STORAGE_KEYS.customDayCount, String(state.customDayCount)],
    [STORAGE_KEYS.hourHeight, String(state.hourHeight)],
    [STORAGE_KEYS.allDayCollapsed, String(state.allDayCollapsed)],
  ];
}

function isCustomDayCount(count: number) {
  return count !== 1 && count !== WEEK_DAY_COUNT;
}

function readDayCount(text: string | null) {
  const count = Number(text);
  return Number.isInteger(count) && count >= 1 && count <= MAX_DAY_COUNT
    ? count
    : null;
}

function isCalendarMode(value: string | null): value is CalendarMode {
  return value === "planned" || value === "actual" || value === "both";
}

export type HourHeight = (typeof HOUR_HEIGHTS)[number];

export interface CalendarViewState {
  mode: CalendarMode;
  dayCount: number;
  dayCountBeforeBoth: number | null;
  customDayCount: number;
  hourHeight: HourHeight;
  allDayCollapsed: boolean;
}

type CalendarViewOptions = {
  type: "timeGrid";
  duration: { days: number };
  dateAlignment: "day";
};
