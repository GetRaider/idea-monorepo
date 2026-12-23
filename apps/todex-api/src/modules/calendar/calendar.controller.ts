import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import {
  CreateAutoscaleLockBodySchema,
  CreateCalendarEventBodySchema,
  CreateCalendarEventTemplateBodySchema,
  DeleteCalendarEventQuerySchema,
  ListCalendarEventsQuerySchema,
  UpdateCalendarEventBodySchema,
  UpdateCalendarEventTemplateBodySchema,
  UpdateTimeDistributionBodySchema,
  TimeOverviewQuerySchema,
  DayForDateSchema,
  UpdateDayOverrideBodySchema,
  RescaleRequestSchema,
  DayQuerySchema,
  RescaleApplyRequestSchema,
  RescaleUndoRequestSchema,
} from "@repo/api/todex";
import type {
  CreateAutoscaleLockBody,
  CreateCalendarEventBody,
  CreateCalendarEventTemplateBody,
  DeleteCalendarEventQuery,
  ListCalendarEventsQuery,
  UpdateCalendarEventBody,
  UpdateCalendarEventTemplateBody,
  UpdateTimeDistributionBody,
  TimeOverviewQuery,
  UpdateDayOverrideBody,
  RescaleRequest,
  DayQuery,
  RescaleApplyRequest,
  RescaleUndoRequest,
} from "@repo/api/todex";

import {
  WorkspaceGuard,
  type WorkspaceRequest,
} from "../../guards/workspace.guard";
import { zodPipe } from "../../pipes/zod-validation.pipe";
import { AutoscaleLocksService } from "./autoscale/autoscale-locks.service";
import { CalendarEventsService } from "./calendar-events.service";
import { CalendarTemplatesService } from "./calendar-templates.service";
import { GoogleCalendarService } from "./google-calendar.service";
import { TimeDistributionService } from "./time-distribution.service";
import { TimeOverviewService } from "./time-overview.service";
import { DayOverridesService } from "./day-overrides.service";
import { AutoscaleApplyService } from "./autoscale/autoscale-apply.service";
import { AutoscaleService } from "./autoscale/autoscale.service";

@Controller("calendar/events")
@UseGuards(WorkspaceGuard)
export class CalendarEventsController {
  constructor(private readonly events: CalendarEventsService) {}

  @Get()
  list(
    @Req() request: WorkspaceRequest,
    @Query(zodPipe(ListCalendarEventsQuerySchema)) query: ListCalendarEventsQuery,
  ) {
    return this.events.list(request.workspaceId, query);
  }

  @Post()
  create(
    @Req() request: WorkspaceRequest,
    @Body(zodPipe(CreateCalendarEventBodySchema)) body: CreateCalendarEventBody,
  ) {
    return this.events.create(request.workspaceId, request.userId, body);
  }

  /** Task ↔ event links across all dates; the calendar hides linked tasks with it. */
  @Get("task-links")
  taskLinks(@Req() request: WorkspaceRequest) {
    return this.events.taskLinks(request.workspaceId);
  }

  @Get(":id")
  get(@Req() request: WorkspaceRequest, @Param("id") eventId: string) {
    return this.events.get(request.workspaceId, eventId);
  }

  @Patch(":id")
  update(
    @Req() request: WorkspaceRequest,
    @Param("id") eventId: string,
    @Body(zodPipe(UpdateCalendarEventBodySchema)) body: UpdateCalendarEventBody,
  ) {
    return this.events.update(
      request.workspaceId,
      request.userId,
      eventId,
      body,
    );
  }

  @Delete(":id")
  async remove(
    @Req() request: WorkspaceRequest,
    @Param("id") eventId: string,
    @Query(zodPipe(DeleteCalendarEventQuerySchema))
    query: DeleteCalendarEventQuery,
  ) {
    await this.events.remove(
      request.workspaceId,
      request.userId,
      eventId,
      query,
    );
    return { ok: true };
  }
}

@Controller("calendar/autoscale-locks")
@UseGuards(WorkspaceGuard)
export class AutoscaleLocksController {
  constructor(private readonly locks: AutoscaleLocksService) {}

  @Get()
  list(@Req() request: WorkspaceRequest) {
    return this.locks.list(request.workspaceId);
  }

  /** Locks a series' occurrences on a date range. */
  @Post(":eventId")
  create(
    @Req() request: WorkspaceRequest,
    @Param("eventId") eventId: string,
    @Body(zodPipe(CreateAutoscaleLockBodySchema)) body: CreateAutoscaleLockBody,
  ) {
    return this.locks.create(request.workspaceId, eventId, body);
  }

  @Delete(":id")
  async remove(@Req() request: WorkspaceRequest, @Param("id") lockId: string) {
    await this.locks.remove(request.workspaceId, lockId);
    return { ok: true };
  }
}

@Controller("calendar/templates")
@UseGuards(WorkspaceGuard)
export class CalendarTemplatesController {
  constructor(private readonly templates: CalendarTemplatesService) {}

  @Get()
  list(@Req() request: WorkspaceRequest) {
    return this.templates.list(request.workspaceId);
  }

  @Post()
  create(
    @Req() request: WorkspaceRequest,
    @Body(zodPipe(CreateCalendarEventTemplateBodySchema))
    body: CreateCalendarEventTemplateBody,
  ) {
    return this.templates.create(request.workspaceId, body);
  }

  @Patch(":id")
  update(
    @Req() request: WorkspaceRequest,
    @Param("id") templateId: string,
    @Body(zodPipe(UpdateCalendarEventTemplateBodySchema))
    body: UpdateCalendarEventTemplateBody,
  ) {
    return this.templates.update(request.workspaceId, templateId, body);
  }

  @Delete(":id")
  async remove(
    @Req() request: WorkspaceRequest,
    @Param("id") templateId: string,
  ) {
    await this.templates.remove(request.workspaceId, templateId);
    return { ok: true };
  }
}

@Controller("calendar/google")
@UseGuards(WorkspaceGuard)
export class GoogleCalendarController {
  constructor(
    private readonly googleCalendar: GoogleCalendarService,
    private readonly events: CalendarEventsService,
  ) {}

  @Get()
  status(@Req() request: WorkspaceRequest) {
    return this.googleCalendar.status(request.userId);
  }

  @Post("sync")
  async sync(@Req() request: WorkspaceRequest) {
    // A manual sync also catches up links made before tasks followed their event.
    await this.events.alignLinkedTasks(request.workspaceId);
    return this.googleCalendar.sync(request.userId, request.workspaceId);
  }

  /** Polled by the calendar: pulls Google's changes only, never fails the request. */
  @Post("pull")
  pull(@Req() request: WorkspaceRequest) {
    return this.googleCalendar.pull(request.userId, request.workspaceId);
  }

  @Delete()
  disconnect(@Req() request: WorkspaceRequest) {
    return this.googleCalendar.disconnect(request.userId);
  }
}

@Controller("calendar/distribution")
@UseGuards(WorkspaceGuard)
export class TimeDistributionController {
  constructor(private readonly distribution: TimeDistributionService) {}

  @Get()
  get(@Req() request: WorkspaceRequest) {
    return this.distribution.get(request.workspaceId);
  }

  @Put()
  update(
    @Req() request: WorkspaceRequest,
    @Body(zodPipe(UpdateTimeDistributionBodySchema))
    body: UpdateTimeDistributionBody,
  ) {
    return this.distribution.update(request.workspaceId, body);
  }
}

@Controller("calendar/overview")
@UseGuards(WorkspaceGuard)
export class TimeOverviewController {
  constructor(private readonly overview: TimeOverviewService) {}

  @Get()
  get(
    @Req() request: WorkspaceRequest,
    @Query(zodPipe(TimeOverviewQuerySchema)) query: TimeOverviewQuery,
  ) {
    return this.overview.overview(request.workspaceId, query);
  }
}

const DateParamPipe = zodPipe(DayForDateSchema.shape.date);

@Controller("calendar/days")
@UseGuards(WorkspaceGuard)
export class DayOverridesController {
  constructor(private readonly days: DayOverridesService) {}

  @Get(":date")
  get(
    @Req() request: WorkspaceRequest,
    @Param("date", DateParamPipe) date: string,
    @Query(zodPipe(DayQuerySchema)) query: DayQuery,
  ) {
    return this.days.get(request.workspaceId, date, query.timeZone);
  }

  @Delete(":date")
  remove(
    @Req() request: WorkspaceRequest,
    @Param("date", DateParamPipe) date: string,
    @Query(zodPipe(DayQuerySchema)) query: DayQuery,
  ) {
    return this.days.remove(request.workspaceId, date, query.timeZone);
  }

  /** Saves the date's start and end (moving its anchor events, given a time zone); it doesn't rescale. */
  @Put(":date")
  update(
    @Req() request: WorkspaceRequest,
    @Param("date", DateParamPipe) date: string,
    @Body(zodPipe(UpdateDayOverrideBodySchema)) body: UpdateDayOverrideBody,
    @Query(zodPipe(DayQuerySchema)) query: DayQuery,
  ) {
    return this.days.update(
      request.workspaceId,
      date,
      body,
      query.timeZone
        ? { userId: request.userId, timeZone: query.timeZone }
        : undefined,
    );
  }
}

@Controller("calendar/autoscale")
@UseGuards(WorkspaceGuard)
export class AutoscaleController {
  constructor(
    private readonly autoscale: AutoscaleService,
    private readonly autoscaleApply: AutoscaleApplyService,
  ) {}

  /** What a rescale of the rest of the day would change; writes nothing. */
  @Post("preview")
  @HttpCode(200)
  preview(
    @Req() request: WorkspaceRequest,
    @Body(zodPipe(RescaleRequestSchema)) body: RescaleRequest,
  ) {
    return this.autoscale.preview(request.workspaceId, body);
  }

  /** Writes the previewed rescale; 409 when the day changed since the preview. */
  @Post("apply")
  @HttpCode(200)
  apply(
    @Req() request: WorkspaceRequest,
    @Body(zodPipe(RescaleApplyRequestSchema)) body: RescaleApplyRequest,
  ) {
    return this.autoscaleApply.apply(request.workspaceId, request.userId, body);
  }

  /** Reverts the last apply on the date. */
  @Post("undo")
  @HttpCode(204)
  async undo(
    @Req() request: WorkspaceRequest,
    @Body(zodPipe(RescaleUndoRequestSchema)) body: RescaleUndoRequest,
  ) {
    await this.autoscaleApply.undo(request.workspaceId, request.userId, body);
  }
}
