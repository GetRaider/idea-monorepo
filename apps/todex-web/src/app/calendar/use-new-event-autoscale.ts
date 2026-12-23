import type { CreateCalendarEventBody } from "@repo/api/todex";

import { usePreference } from "../settings/use-preference";

/** What a new event starts with. Flexible is what an event without its own mode does anyway. */
export function useNewEventAutoscale(): Pick<
  CreateCalendarEventBody,
  "autoscaleMode"
> {
  const { value } = usePreference("eventAutoscale");
  return value === "locked" ? { autoscaleMode: value } : {};
}
