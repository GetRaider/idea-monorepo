import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { and, asc, eq } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { randomUUID } from "crypto";
import type { AutoscaleLock, CreateAutoscaleLockBody } from "@repo/api/todex";

import { autoscaleLocks, calendarEvents } from "../../../db/schema";
import { DRIZZLE_DB } from "../../../db/tokens";

@Injectable()
export class AutoscaleLocksService {
  constructor(@Inject(DRIZZLE_DB) private readonly db: NodePgDatabase) {}

  async list(workspaceId: string): Promise<AutoscaleLock[]> {
    const rows = await this.db
      .select()
      .from(autoscaleLocks)
      .where(eq(autoscaleLocks.workspaceId, workspaceId))
      .orderBy(asc(autoscaleLocks.fromDate));
    return rows.map(toLock);
  }

  /** Locks occurrences of a series on a date range (one date = one occurrence). */
  async create(
    workspaceId: string,
    eventId: string,
    body: CreateAutoscaleLockBody,
  ): Promise<AutoscaleLock> {
    const [event] = await this.db
      .select({
        seriesEventId: calendarEvents.seriesEventId,
        recurrence: calendarEvents.recurrence,
        rawRrule: calendarEvents.rawRrule,
      })
      .from(calendarEvents)
      .where(
        and(eq(calendarEvents.id, eventId), eq(calendarEvents.workspaceId, workspaceId)),
      );
    if (!event) throw new NotFoundException("Calendar event");
    const master = !event.seriesEventId && (event.recurrence != null || event.rawRrule != null);
    if (!master) {
      throw new BadRequestException("Only a repeating event can be locked by date");
    }
    const [row] = await this.db
      .insert(autoscaleLocks)
      .values({ id: randomUUID(), workspaceId, eventId, ...body })
      .returning();
    if (!row) throw new BadRequestException("Could not lock the event");
    return toLock(row);
  }

  async remove(workspaceId: string, lockId: string): Promise<void> {
    const removed = await this.db
      .delete(autoscaleLocks)
      .where(and(eq(autoscaleLocks.id, lockId), eq(autoscaleLocks.workspaceId, workspaceId)))
      .returning({ id: autoscaleLocks.id });
    if (removed.length === 0) throw new NotFoundException("Lock");
  }
}

function toLock(row: typeof autoscaleLocks.$inferSelect): AutoscaleLock {
  return {
    id: row.id,
    eventId: row.eventId,
    fromDate: row.fromDate,
    untilDate: row.untilDate,
  };
}
