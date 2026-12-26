import { Module, OnModuleDestroy, OnModuleInit } from "@nestjs/common";

import { CalendarModule } from "../calendar/calendar.module";
import { EpicsModule } from "../epics/epics.module";
import { RelationsModule } from "../relations/relations.module";
import { SpacesModule } from "../spaces/spaces.module";
import { WorkspaceModule } from "../workspace/workspace.module";
import { RecurrenceService } from "./recurrence.service";
import { SeriesController, TasksController } from "./tasks.controller";
import { TaskActivityService } from "./task-activity.service";
import { TaskAgentReportsService } from "./task-agent-reports.service";
import { TasksService } from "./tasks.service";

@Module({
  imports: [
    WorkspaceModule,
    SpacesModule,
    EpicsModule,
    RelationsModule,
    CalendarModule,
  ],
  controllers: [TasksController, SeriesController],
  providers: [
    TasksService,
    RecurrenceService,
    TaskActivityService,
    TaskAgentReportsService,
  ],
  exports: [TasksService, RecurrenceService, TaskAgentReportsService],
})
export class TasksModule implements OnModuleInit, OnModuleDestroy {
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(private readonly recurrence: RecurrenceService) {}

  onModuleInit() {
    this.timer = setInterval(() => {
      void this.recurrence.materializeDue().catch(() => undefined);
    }, 60_000);
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }
}
