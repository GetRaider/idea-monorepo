import { z } from "zod";

import { AutoscaleModeSchema } from "./autoscale.ts";
import { IsoDateTimeSchema } from "./iso.ts";
import { TaskRecurrenceSchema } from "./recurrence.ts";

export const CalendarRsvpStatusSchema = z.enum(["yes", "no", "maybe"]);

/** "following" ends the series before `originalStart` and starts a new one there with the change. */
export const CalendarEventScopeSchema = z.enum(["instance", "following", "series"]);

export const CalendarEventSchema = z.object({
  id: z.string(),
  workspaceId: z.string(),
  seriesEventId: z.string().nullable(),
  title: z.string(),
  start: IsoDateTimeSchema,
  end: IsoDateTimeSchema,
  allDay: z.boolean(),
  timeZone: z.string(),
  recurrence: TaskRecurrenceSchema.nullable(),
  rawRrule: z.string().nullable(),
  description: z.string(),
  taskScope: z.array(z.string()),
  participants: z.array(z.string()),
  rsvpStatus: CalendarRsvpStatusSchema.nullable(),
  spaceId: z.string().nullable(),
  googleEventId: z.string().nullable(),
  googleEtag: z.string().nullable(),
  organizerSelf: z.boolean(),
  originalStart: IsoDateTimeSchema.nullable(),
  cancelled: z.boolean(),
  /** null = inherit: the series mode for an exception, Flexible otherwise. */
  autoscaleMode: AutoscaleModeSchema.nullable(),
  /** Travel time around the event (e.g. to the gym and back); it moves with the event and counts toward no Space. */
  bufferBeforeMinutes: z.number().int(),
  bufferAfterMinutes: z.number().int(),
  /** The video call link Google attached (Meet, or one found in the location). */
  meetingUrl: z.string().nullable(),
  createdAt: IsoDateTimeSchema,
  updatedAt: IsoDateTimeSchema,
});

export const ListCalendarEventsQuerySchema = z
  .object({
    from: IsoDateTimeSchema,
    to: IsoDateTimeSchema,
    spaceId: z
      .union([z.string().min(1), z.array(z.string().min(1))])
      .optional()
      .transform((value) => {
        if (!value) return undefined;
        const values = Array.isArray(value) ? value : [value];
        const ids = values.flatMap((item) =>
          item
            .split(",")
            .map((part) => part.trim())
            .filter(Boolean),
        );
        return ids.length > 0 ? ids : undefined;
      }),
  })
  .refine((value) => Date.parse(value.from) < Date.parse(value.to), {
    message: "to must be after from",
  });

const eventFields = {
  title: z.string().trim().min(1).max(500),
  start: IsoDateTimeSchema,
  end: IsoDateTimeSchema,
  allDay: z.boolean().optional(),
  timeZone: z.string().trim().min(1).max(100),
  recurrence: TaskRecurrenceSchema.nullable().optional(),
  description: z.string().max(20_000).optional(),
  taskScope: z.array(z.string().trim().min(1)).max(50).optional(),
  participants: z.array(z.string().trim().email()).max(50).optional(),
  rsvpStatus: CalendarRsvpStatusSchema.nullable().optional(),
  spaceId: z.string().min(1).nullable().optional(),
  autoscaleMode: AutoscaleModeSchema.nullable().optional(),
  bufferBeforeMinutes: z.number().int().min(0).max(240).optional(),
  bufferAfterMinutes: z.number().int().min(0).max(240).optional(),
};

export const CreateCalendarEventBodySchema = z
  .object(eventFields)
  .strict()
  .refine((value) => Date.parse(value.start) < Date.parse(value.end), {
    message: "end must be after start",
  });

export const UpdateCalendarEventBodySchema = z
  .object({
    ...eventFields,
    title: eventFields.title.optional(),
    start: eventFields.start.optional(),
    end: eventFields.end.optional(),
    timeZone: eventFields.timeZone.optional(),
    scope: CalendarEventScopeSchema.optional(),
    originalStart: IsoDateTimeSchema.optional(),
    /** Email the guests about this change (Google sendUpdates=all). Default: no emails. */
    notifyGuests: z.boolean().optional(),
  })
  .strict()
  .refine(
    (value) =>
      value.start == null ||
      value.end == null ||
      Date.parse(value.start) < Date.parse(value.end),
    { message: "end must be after start" },
  );

export const DeleteCalendarEventQuerySchema = z.object({
  scope: CalendarEventScopeSchema.optional(),
  originalStart: IsoDateTimeSchema.optional(),
  /** "true" cancels the meeting with the guests: they get Google's cancellation email. */
  notifyGuests: z
    .enum(["true", "false"])
    .transform((value) => value === "true")
    .optional(),
});

export const CalendarEventTemplateSchema = z.object({
  id: z.string(),
  workspaceId: z.string(),
  spaceId: z.string().nullable(),
  title: z.string(),
  durationMinutes: z.number().int().positive(),
  description: z.string(),
  taskScope: z.array(z.string()),
  createdAt: IsoDateTimeSchema,
  updatedAt: IsoDateTimeSchema,
});

export const CreateCalendarEventTemplateBodySchema = z
  .object({
    title: z.string().trim().min(1).max(500),
    durationMinutes: z.number().int().min(15).max(24 * 60),
    description: z.string().max(20_000).optional(),
    taskScope: z.array(z.string().trim().min(1)).max(50).optional(),
    spaceId: z.string().min(1).nullable().optional(),
  })
  .strict();

export const UpdateCalendarEventTemplateBodySchema =
  CreateCalendarEventTemplateBodySchema.partial().strict();

export const GoogleCalendarIntegrationSchema = z.object({
  connected: z.boolean(),
  enabled: z.boolean(),
  calendarId: z.string(),
  lastSyncAt: IsoDateTimeSchema.nullable(),
  lastError: z.string().nullable(),
  needsConsent: z.boolean(),
});

/** One task linked to one event's scope; recurring events link every occurrence. */
export const CalendarTaskLinkSchema = z.object({
  taskId: z.string(),
  /** The linked task's recurring series, so its future previews hide too. */
  taskSeriesId: z.string().nullable(),
  eventId: z.string(),
  title: z.string(),
  start: IsoDateTimeSchema,
  recurring: z.boolean(),
});

/** Result of a background pull: how many Google events changed since the last one. */
export const GooglePullResultSchema = z.object({ changed: z.number().int() });

export type CalendarRsvpStatus = z.infer<typeof CalendarRsvpStatusSchema>;
export type CalendarEventScope = z.infer<typeof CalendarEventScopeSchema>;
export type CalendarEvent = z.infer<typeof CalendarEventSchema>;
export type ListCalendarEventsQuery = z.infer<
  typeof ListCalendarEventsQuerySchema
>;
export type CreateCalendarEventBody = z.infer<
  typeof CreateCalendarEventBodySchema
>;
export type UpdateCalendarEventBody = z.infer<
  typeof UpdateCalendarEventBodySchema
>;
export type DeleteCalendarEventQuery = z.infer<
  typeof DeleteCalendarEventQuerySchema
>;
export type CalendarEventTemplate = z.infer<typeof CalendarEventTemplateSchema>;
export type CreateCalendarEventTemplateBody = z.infer<
  typeof CreateCalendarEventTemplateBodySchema
>;
export type UpdateCalendarEventTemplateBody = z.infer<
  typeof UpdateCalendarEventTemplateBodySchema
>;
export type GoogleCalendarIntegration = z.infer<
  typeof GoogleCalendarIntegrationSchema
>;
export type GooglePullResult = z.infer<typeof GooglePullResultSchema>;
export type CalendarTaskLink = z.infer<typeof CalendarTaskLinkSchema>;
