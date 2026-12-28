import type { CalendarMode } from "./calendar-blocks";

export const HOUR_HEIGHTS = [36, 44, 52, 64, 80, 100] as const;
export const DEFAULT_HOUR_HEIGHT: HourHeight = 52;
export const DEFAULT_DAY_COUNT = 3;
export const WEEK_DAY_COUNT = 7;
export const MAX_DAY_COUNT = 14;
export const MAX_BOTH_DAY_COUNT = 2;
/** From this many days blocks show only their title. */
export const DENSE_DAY_COUNT = 8;

export const DEFAULT_FILTERS: CalendarFilters = {
  events: true,
  tasks: true,
  busy: true,
  taskScope: false,
  hiddenSpaceIds: [],
};

export const DEFAULT_VIEW_STATE: CalendarViewState = {
  mode: "planned",
  dayCount: DEFAULT_DAY_COUNT,
  dayCountBeforeBoth: null,
  customDayCount: DEFAULT_DAY_COUNT,
  hourHeight: DEFAULT_HOUR_HEIGHT,
  allDayCollapsed: false,
  miniMonthOpen: false,
  filters: DEFAULT_FILTERS,
};

const STORAGE_KEYS = {
  mode: "todex.calendar.mode",
  dayCount: "todex.calendar.dayCount",
  dayCountBeforeBoth: "todex.calendar.dayCountBeforeBoth",
  customDayCount: "todex.calendar.customDayCount",
  hourHeight: "todex.calendar.hourHeight",
  allDayCollapsed: "todex.calendar.allDayCollapsed",
  miniMonthOpen: "todex.calendar.miniMonthOpen",
  filters: "todex.calendar.filters",
} as const satisfies Record<keyof CalendarViewState, string>;

/** FullCalendar views for 1 to 14 days, each starting on the day it is opened at and paged by its length. */
export const CALENDAR_VIEWS: Record<string, CalendarViewOptions> =
  Object.fromEntries(
    Array.from({ length: MAX_DAY_COUNT }, (_, index) => [
      calendarViewName(index + 1),
      {
        type: "timeGrid",
        duration: { days: index + 1 },
        dateAlignment: "day",
        // Without it the arrows follow the alignment and move one day.
        dateIncrement: { days: index + 1 },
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

/** Space order in the calendar's lists. */
export function inboxFirst<S extends { isInbox: boolean }>(spaces: S[]): S[] {
  return [
    ...spaces.filter((space) => space.isInbox),
    ...spaces.filter((space) => !space.isInbox),
  ];
}

/** The hidden Spaces that still exist; a deleted one stays in storage but means nothing. */
export function hiddenSpaces<S extends { id: string }>(
  filters: CalendarFilters,
  spaces: S[],
): S[] {
  return spaces.filter((space) => filters.hiddenSpaceIds.includes(space.id));
}

/** The Filter badge: hidden Spaces plus each switch that is off its default. */
export function countActiveFilters(
  filters: CalendarFilters,
  spaces: { id: string }[],
): number {
  const changedSwitches = FILTER_SWITCHES.filter(
    (name) => filters[name] !== DEFAULT_FILTERS[name],
  );
  return changedSwitches.length + hiddenSpaces(filters, spaces).length;
}

export function withSpaceShown(
  filters: CalendarFilters,
  spaceId: string,
  shown: boolean,
): CalendarFilters {
  const others = filters.hiddenSpaceIds.filter((id) => id !== spaceId);
  return { ...filters, hiddenSpaceIds: shown ? others : [...others, spaceId] };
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
    miniMonthOpen: read(STORAGE_KEYS.miniMonthOpen) === "true",
    filters: readFilters(read(STORAGE_KEYS.filters)),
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
    [STORAGE_KEYS.miniMonthOpen, String(state.miniMonthOpen)],
    [STORAGE_KEYS.filters, JSON.stringify(state.filters)],
  ];
}

function readFilters(text: string | null): CalendarFilters {
  const stored = parseObject(text);
  const readSwitch = (name: FilterSwitch) => {
    const value = stored[name];
    return typeof value === "boolean" ? value : DEFAULT_FILTERS[name];
  };
  return {
    events: readSwitch("events"),
    tasks: readSwitch("tasks"),
    taskScope: readSwitch("taskScope"),
    // The account keeps this one.
    busy: DEFAULT_FILTERS.busy,
    hiddenSpaceIds: Array.isArray(stored.hiddenSpaceIds)
      ? stored.hiddenSpaceIds.filter((id) => typeof id === "string")
      : [],
  };
}

function parseObject(text: string | null): Record<string, unknown> {
  try {
    const value: unknown = JSON.parse(text ?? "{}");
    return value && typeof value === "object"
      ? (value as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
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

const FILTER_SWITCHES = ["events", "tasks", "taskScope", "busy"] as const;

type FilterSwitch = (typeof FILTER_SWITCHES)[number];

export interface CalendarFilters {
  events: boolean;
  tasks: boolean;
  /** Lists an event's tasks inside its block. */
  taskScope: boolean;
  /** Events that others organize in Google Calendar. */
  busy: boolean;
  hiddenSpaceIds: string[];
}

export type HourHeight = (typeof HOUR_HEIGHTS)[number];

export interface CalendarViewState {
  mode: CalendarMode;
  dayCount: number;
  dayCountBeforeBoth: number | null;
  customDayCount: number;
  hourHeight: HourHeight;
  allDayCollapsed: boolean;
  miniMonthOpen: boolean;
  filters: CalendarFilters;
}

type CalendarViewOptions = {
  type: "timeGrid";
  duration: { days: number };
  dateAlignment: "day";
  dateIncrement: { days: number };
};
