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
} from "./calendar.controller";
import { CalendarTemplatesService } from "./calendar-templates.service";
import { GoogleCalendarService } from "./google-calendar.service";
import { TimeDistributionService } from "./time-distribution.service";
import { TimeOverviewService } from "./time-overview.service";

@Module({
  imports: [WorkspaceModule, RelationsModule, ExecutionModule],
  controllers: [
    AutoscaleLocksController,
    CalendarEventsController,
    CalendarTemplatesController,
    GoogleCalendarController,
    TimeDistributionController,
    TimeOverviewController,
  ],
  providers: [
    AutoscaleLocksService,
    CalendarEventsService,
    CalendarTemplatesService,
    GoogleCalendarService,
    TimeDistributionService,
    TimeOverviewService,
  ],
  exports: [CalendarEventsService],
})
export class CalendarModule {}
