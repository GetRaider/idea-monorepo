/**
 * The length of every user-writable text field, in one place.
 *
 * Each entry is enforced twice: by a Zod `max()` on the wire and by a `check (length(col) <= n)`
 * in Postgres, so a write that does not come through the HTTP API is bounded too. Change the
 * number here and both layers follow.
 */
export const TEXT_LIMITS = {
  /** An epic name, a Space section name: a label inside a row. */
  shortName: 80,
  /** A Counter section name. */
  sectionName: 100,
  /** A Space, folder or workspace name, a doc title, a Counter name, a session title. */
  name: 200,
  /** A Space or folder icon: one grapheme in practice, with room for a modifier. */
  emoji: 16,
  /** A Task's one-line summary. */
  taskSummary: 500,
  /** A Task's committed result, a Counter's skip reason. */
  shortText: 500,
  /** An epic description, an event description. */
  longText: 4000,
  /** Sanitized rich text: a Task description. */
  richText: 20000,
  /** A reference url. */
  url: 2048,
  /** An IANA time zone name. */
  timeZone: 100,
  /** One agent memory. */
  memory: 2000,
} as const;
