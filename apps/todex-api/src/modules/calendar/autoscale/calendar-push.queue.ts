import { Injectable, Logger, OnModuleDestroy } from "@nestjs/common";
import { Queue } from "bullmq";

import { env } from "../../../env/env";

const CALENDAR_PUSH_QUEUE_NAME = "calendar-push";

/** Pushes the events one rescale wrote to Google, retried apart from the request. */
@Injectable()
export class CalendarPushQueue implements OnModuleDestroy {
  private readonly logger = new Logger(CalendarPushQueue.name);
  private readonly queue =
    env.nodeEnv === "test"
      ? null
      : new Queue(CALENDAR_PUSH_QUEUE_NAME, {
          connection: { url: env.redis.url },
        });

  async enqueue(job: CalendarPushJob): Promise<void> {
    if (!this.queue || job.eventIds.length === 0) return;
    try {
      await this.queue.add("push", job, {
        jobId: job.jobId,
        attempts: 3,
        backoff: { type: "exponential", delay: 1000 },
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      if (/already exists/i.test(message)) return;
      this.logger.error(`Failed to enqueue calendar push ${job.jobId}`);
      throw error;
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.queue?.close();
  }
}

export { CALENDAR_PUSH_QUEUE_NAME };

export interface CalendarPushJob {
  jobId: string;
  userId: string;
  workspaceId: string;
  eventIds: string[];
}
