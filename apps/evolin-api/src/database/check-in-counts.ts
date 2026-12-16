import { sql } from "drizzle-orm";

import { checkIns } from "./schema";

export const checkInCounts = {
  completed:
    sql<number>`count(*) filter (where ${checkIns.status} = 'completed')`.mapWith(
      Number,
    ),
  failed:
    sql<number>`count(*) filter (where ${checkIns.status} = 'failed')`.mapWith(
      Number,
    ),
  skipped:
    sql<number>`count(*) filter (where ${checkIns.status} = 'skipped')`.mapWith(
      Number,
    ),
};
