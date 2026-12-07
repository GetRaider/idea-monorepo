/**
 * A task-scope edit made on one occurrence (`before` → `after`), applied to
 * another scope: only the tasks it added or removed change there, so a series
 * or other occurrence keeps tasks this occurrence never showed.
 */
export function applyScopeEdit(
  target: string[],
  before: string[],
  after: string[],
): string[] {
  const removed = new Set(before.filter((id) => !after.includes(id)));
  const kept = target.filter((id) => !removed.has(id));
  const added = after.filter((id) => !before.includes(id) && !kept.includes(id));
  return [...kept, ...added];
}
