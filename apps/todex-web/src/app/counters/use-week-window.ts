"use client";

import { useState } from "react";
import { addDaysToDate } from "@repo/api/todex";

import { useWeekStart } from "@lib/use-week-start";

import { endOfWeek, localToday } from "./counter-helpers";

/** Which calendar week is on screen, stepping back a week at a time. */
export function useWeekWindow(): WeekWindow {
  const [weeksBack, setWeeksBack] = useState(0);
  const until = addDaysToDate(
    endOfWeek(localToday(), useWeekStart()),
    -7 * weeksBack,
  );
  return { weeksBack, setWeeksBack, from: addDaysToDate(until, -6), until };
}

export interface WeekWindow {
  weeksBack: number;
  setWeeksBack: (weeksBack: number) => void;
  from: string;
  until: string;
}
