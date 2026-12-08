export function hasParentCycle(
  taskId: string,
  newParentId: string | null,
  parentById: Map<string, string | null>,
): boolean {
  if (!newParentId) return false;
  if (newParentId === taskId) return true;

  const visited = new Set<string>();
  let current: string | null = newParentId;

  while (current) {
    if (current === taskId) return true;
    if (visited.has(current)) return true;
    visited.add(current);
    current = parentById.get(current) ?? null;
  }

  return false;
}

/** Letters taken from the board name: `Product` → `PRO`, `Take and Do` → `TAD`. */
export function boardTaskKeyPrefix(name: string): string {
  const words = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .split(/[^A-Za-z0-9]+/)
    .filter((word) => word.length > 0);
  const single = words[0];
  const raw =
    words.length === 0 || !single
      ? "T"
      : words.length === 1
        ? single.slice(0, 3)
        : words
            .map((word) => word[0] ?? "")
            .join("")
            .slice(0, 4);
  const prefix = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return prefix.length > 0 ? prefix : "T";
}

export function uniqueTaskKeyPrefix(
  name: string,
  taken: ReadonlySet<string>,
): string {
  const base = boardTaskKeyPrefix(name);
  if (!taken.has(base)) return base;
  for (let suffix = 2; suffix < 100; suffix += 1) {
    const candidate = `${base}${suffix}`;
    if (!taken.has(candidate)) return candidate;
  }
  return `${base}${taken.size + 2}`;
}

export function formatTaskKey(prefix: string, sequence: number): string {
  return `${prefix}-${sequence}`;
}
