import { Module } from "@nestjs/common";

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
} from "./calendar.controller";
import { CalendarTemplatesService } from "./calendar-templates.service";
import { GoogleCalendarService } from "./google-calendar.service";
import { TimeDistributionService } from "./time-distribution.service";

@Module({
  imports: [WorkspaceModule, RelationsModule],
  controllers: [
    AutoscaleLocksController,
    CalendarEventsController,
    CalendarTemplatesController,
    GoogleCalendarController,
    TimeDistributionController,
  ],
  providers: [
    AutoscaleLocksService,
    CalendarEventsService,
    CalendarTemplatesService,
    GoogleCalendarService,
    TimeDistributionService,
  ],
  exports: [CalendarEventsService],
})
export class CalendarModule {}
