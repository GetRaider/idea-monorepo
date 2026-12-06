import { Module } from "@nestjs/common";

import { ExecutionModule } from "../execution/execution.module";
import { RelationsModule } from "../relations/relations.module";
import { WorkspaceModule } from "../workspace/workspace.module";
import { CalendarEventsService } from "./calendar-events.service";
import { AutoscaleLocksService } from "./autoscale/autoscale-locks.service";
import {
  AutoscaleLocksController,
  CalendarEventsController,
  CalendarTemplatesController,
  GoogleCalendarController,
  TimeDistributionController,
  TimeOverviewController,
  DayOverridesController,
  AutoscaleController,
} from "./calendar.controller";
import { CalendarTemplatesService } from "./calendar-templates.service";
import { GoogleCalendarService } from "./google-calendar.service";
import { TimeDistributionService } from "./time-distribution.service";
import { TimeOverviewService } from "./time-overview.service";
import { DayOverridesService } from "./day-overrides.service";
import { AutoscaleApplyService } from "./autoscale/autoscale-apply.service";
import { AutoscaleService } from "./autoscale/autoscale.service";
import { CalendarPushQueue } from "./autoscale/calendar-push.queue";
import { CalendarPushWorker } from "./autoscale/calendar-push.worker";

@Module({
  imports: [WorkspaceModule, RelationsModule, ExecutionModule],
  controllers: [
    AutoscaleLocksController,
    CalendarEventsController,
    CalendarTemplatesController,
    GoogleCalendarController,
    TimeDistributionController,
    TimeOverviewController,
    DayOverridesController,
    AutoscaleController,
  ],
  providers: [
    AutoscaleLocksService,
    CalendarEventsService,
    CalendarTemplatesService,
    GoogleCalendarService,
    TimeDistributionService,
    TimeOverviewService,
    DayOverridesService,
    AutoscaleService,
    AutoscaleApplyService,
    CalendarPushQueue,
    CalendarPushWorker,
  ],
  exports: [CalendarEventsService, GoogleCalendarService],
})
export class CalendarModule {}
