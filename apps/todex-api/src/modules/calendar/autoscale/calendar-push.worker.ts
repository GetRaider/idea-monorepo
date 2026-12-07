import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from "@nestjs/common";
import { Worker } from "bullmq";

import { env } from "../../../env/env";
import { GoogleCalendarService } from "../google-calendar.service";
import { CALENDAR_PUSH_QUEUE_NAME } from "./calendar-push.queue";

@Injectable()
export class CalendarPushWorker implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(CalendarPushWorker.name);
  private worker: Worker | null = null;

  constructor(private readonly googleCalendar: GoogleCalendarService) {}

  onModuleInit(): void {
    if (env.nodeEnv === "test") return;
    this.worker = new Worker(
      CALENDAR_PUSH_QUEUE_NAME,
      async (bullJob) => {
        const job = readJob(bullJob.data);
        if (!job) return;
        await this.googleCalendar.pushEvents(
          job.userId,
          job.workspaceId,
          job.eventIds,
        );
      },
      { connection: { url: env.redis.url } },
    );
    this.worker.on("failed", (bullJob, error) => {
      this.logger.error(
        `Calendar push ${bullJob?.id ?? "unknown"} failed: ${error.message}`,
      );
    });
  }

  async onModuleDestroy(): Promise<void> {
    await this.worker?.close();
  }
}

function readJob(data: unknown) {
  if (!data || typeof data !== "object") return null;
  const record = data as Record<string, unknown>;
  if (
    typeof record.userId !== "string" ||
    typeof record.workspaceId !== "string" ||
    !Array.isArray(record.eventIds) ||
    !record.eventIds.every((id) => typeof id === "string")
  ) {
    return null;
  }
  return {
    userId: record.userId,
    workspaceId: record.workspaceId,
    eventIds: record.eventIds as string[],
  };
}
