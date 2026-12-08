import { z } from "zod";

/**
 * An instant on the wire: an ISO 8601 date-time with an offset, as `Date.toISOString()` writes
 * it. `Date.parse` used to be the only check, which accepts `"Mon Dec 1 2026"` and other
 * locale-dependent spellings and lets them reach the database.
 */
export const IsoDateTimeSchema = z.iso.datetime({ offset: true });
