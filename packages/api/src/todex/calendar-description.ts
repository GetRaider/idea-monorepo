const PROPS_HEADING = "# Todex";
const TASK_PROPS_HEADING = "# Todex Task";
const SCOPE_HEADING = "# Task Scope";
const DESCRIPTION_HEADING = "# Description";

const STATUS_LABEL: Record<string, string> = {
  todo: "To Do",
  in_progress: "In Progress",
  done: "Done",
  cancelled: "Cancelled",
};

/**
 * The Google description of a Todex event: a read-only props block, the task scope
 * as checkboxes, then the free-text description. Only scope and description are read back.
 */
export function formatGoogleEventDescription(input: {
  details?: string[];
  tasks: GoogleScopeTask[];
  description: string;
}): string {
  const details = (input.details ?? []).filter((line) => line.trim());
  const scoped = input.tasks.filter((task) => task.summary.trim().length > 0);
  const description = input.description.trim();
  if (details.length === 0 && scoped.length === 0) return description;
  const sections: string[] = [];
  if (details.length > 0) sections.push([PROPS_HEADING, ...details].join("\n"));
  if (scoped.length > 0) {
    sections.push([SCOPE_HEADING, ...scoped.flatMap(scopeTaskLines)].join("\n"));
  }
  if (description) sections.push(`${DESCRIPTION_HEADING}\n${description}`);
  return sections.join("\n\n");
}

/** A checkbox line, then an indented props line the parser skips. */
function scopeTaskLines(task: GoogleScopeTask): string[] {
  const props = [
    task.status ? `Status: ${STATUS_LABEL[task.status] ?? task.status}` : null,
    task.priority ? `Priority: ${capitalize(task.priority)}` : null,
    task.estimation ? `Estimate: ${formatMinutes(task.estimation)}` : null,
  ].filter((part): part is string => part != null);
  const box = task.status === "done" ? "[x]" : "[]";
  const head = `${box} ${task.summary.trim()}`;
  return props.length > 0 ? [head, `    ${props.join(" · ")}`] : [head];
}

/** The Google description of a scheduled task: its props, then its own description. */
export function formatGoogleTaskDescription(task: {
  taskKey: string;
  status: string;
  priority: string;
  spaceName: string | null;
  estimation: number | null;
  description: string;
}): string {
  const details = [
    `Key: ${task.taskKey}`,
    `Status: ${STATUS_LABEL[task.status] ?? task.status}`,
    `Priority: ${capitalize(task.priority)}`,
    ...(task.spaceName ? [`Space: ${task.spaceName}`] : []),
    ...(task.estimation ? [`Estimate: ${formatMinutes(task.estimation)}`] : []),
  ];
  const head = [TASK_PROPS_HEADING, ...details].join("\n");
  const description = task.description.trim();
  return description
    ? `${head}\n\n${DESCRIPTION_HEADING}\n${description}`
    : head;
}

export function parseGoogleEventDescription(text: string): {
  scopeLines: string[];
  description: string;
} {
  const normalized = text.replace(/\r\n/g, "\n");
  const scopeAt = headingAt(normalized, SCOPE_HEADING);
  const descriptionAt = headingAt(normalized, DESCRIPTION_HEADING);
  const propsAt = headingAt(normalized, PROPS_HEADING);
  if (scopeAt === -1 && descriptionAt === -1 && propsAt === -1) {
    return { scopeLines: [], description: normalized.trim() };
  }
  // The description runs to the end, so it may hold headings of its own.
  const description =
    descriptionAt === -1
      ? ""
      : normalized.slice(descriptionAt + DESCRIPTION_HEADING.length).trim();
  const scopeBlock =
    scopeAt === -1 || (descriptionAt !== -1 && scopeAt > descriptionAt)
      ? ""
      : normalized.slice(
          scopeAt + SCOPE_HEADING.length,
          descriptionAt === -1 ? undefined : descriptionAt,
        );
  const scopeLines = scopeBlock
    .split("\n")
    .map(checkboxLine)
    .filter((line): line is string => line != null);
  return { scopeLines, description };
}

/** Index of a heading that starts a line, ignoring longer headings such as "# Todex Task". */
function headingAt(text: string, heading: string): number {
  const pattern = new RegExp(
    `(^|\\n)${heading.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?=\\n|$)`,
  );
  const match = pattern.exec(text);
  if (!match) return -1;
  return match.index + match[1]!.length;
}

function checkboxLine(line: string): string | null {
  const match = /^\s*\[[ xX]?\]\s*(.+)\s*$/.exec(line);
  const text = match?.[1]?.trim();
  return text ? text : null;
}

function capitalize(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function formatMinutes(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest}m`;
  return rest === 0 ? `${hours}h` : `${hours}h ${rest}m`;
}

export type GoogleScopeTask = {
  summary: string;
  status?: string;
  priority?: string;
  estimation?: number | null;
};
