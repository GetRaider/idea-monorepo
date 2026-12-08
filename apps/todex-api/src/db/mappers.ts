import {
  DEFAULT_SPACE_COLOR,
  DocType,
  readGoalDocBody,
  readTaskRecurrence,
  SpaceColorSchema,
  type SpaceSection,
  type CalendarEvent,
  type CalendarEventTemplate,
  type SpaceProgressStage,
  type CommonDocBody,
  type Doc,
  type DocSummary,
  type ExecutionQueueItem,
  type ExecutionQueueTask,
  type ExecutionSession,
  type DocFolder,
  type SpaceFolder,
  type Task,
  type Space,
  type Workspace,
  type WorkspaceMember,
} from "@repo/api/todex";

import type {
  SpaceSectionRow,
  SpaceProgressStageRow,
  CalendarEventRow,
  CalendarEventTemplateRow,
  DocRow,
  ExecutionQueueRow,
  DocFolderRow,
  ExecutionSessionRow,
  SpaceFolderRow,
  SpaceRow,
  TaskRow,
  WorkspaceMemberRow,
  WorkspaceRow,
} from "./schema";

export function toIso(value: Date | null): string | null {
  if (!value) return null;
  return value.toISOString();
}

export function parseIsoDate(value: string | null | undefined): Date | null {
  if (value == null) return null;
  return new Date(value);
}

export function mapWorkspace(row: WorkspaceRow): Workspace {
  return {
    id: row.id,
    name: row.name,
    taskSeq: row.taskSeq,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function mapWorkspaceMember(row: WorkspaceMemberRow): WorkspaceMember {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    userId: row.userId,
    role: row.role,
    createdAt: row.createdAt.toISOString(),
  };
}

export function mapSpaceFolder(row: SpaceFolderRow): SpaceFolder {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    name: row.name,
    emoji: row.emoji,
    position: row.position,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function mapDocFolder(row: DocFolderRow): DocFolder {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    spaceId: row.spaceId,
    parentId: row.parentId,
    name: row.name,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function mapSpace(row: SpaceRow): Space {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    folderId: row.spaceFolderId,
    isInbox: row.isInbox,
    name: row.name,
    emoji: row.emoji,
    color: SpaceColorSchema.catch(DEFAULT_SPACE_COLOR).parse(row.color),
    position: row.position,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function mapSpaceSection(row: SpaceSectionRow): SpaceSection {
  return {
    id: row.id,
    spaceId: row.spaceId,
    name: row.name,
    position: row.position,
    isDefault: row.isDefault,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function mapSpaceProgressStage(
  row: SpaceProgressStageRow,
): SpaceProgressStage {
  return {
    id: row.id,
    spaceId: row.spaceId,
    name: row.name,
    position: row.position,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function mapDocSummary(
  row: DocSummaryRow,
  progressPercent: number | null = null,
  hostsDatabase = false,
): DocSummary {
  const summary = {
    id: row.id,
    workspaceId: row.workspaceId,
    spaceId: row.spaceId,
    folderId: row.folderId,
    databaseId: row.databaseId,
    properties: row.properties,
    type: row.type,
    docKey: row.docKey,
    title: row.title,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    hostsDatabase,
  };
  if (row.type !== DocType.GOAL) {
    return {
      ...summary,
      goalStatus: null,
      goalDeadline: null,
      progressPercent: null,
    };
  }
  const body = readGoalDocBody(row.body);
  return {
    ...summary,
    goalStatus: body.status,
    goalDeadline: body.deadline,
    progressPercent: progressPercent ?? 0,
  };
}

export function mapDoc(row: DocRow, linkedTaskIds: string[]): Doc {
  const summary = mapDocSummary(row);
  if (row.type === DocType.COMMON) {
    return {
      ...summary,
      type: DocType.COMMON,
      body: row.body as CommonDocBody,
    };
  }
  return {
    ...summary,
    type: DocType.GOAL,
    body: readGoalDocBody(row.body),
    linkedTaskIds: [...linkedTaskIds].sort(),
  };
}

export function mapTask(
  row: TaskRow,
  goalId: string | null = null,
  actualTime = 0,
  slots: Array<{
    id: string;
    startAt: Date;
    endAt: Date;
    retiredAt: Date | null;
  }> = [],
  conflicts: Task["conflicts"] = [],
): Task {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    spaceId: row.spaceId,
    taskKey: row.taskKey,
    summary: row.summary,
    description: row.description,
    outcome: row.outcome,
    status: row.status,
    priority: row.priority,
    complexity: row.complexity,
    dueDate: toIso(row.dueDate),
    estimation: row.estimation,
    actualTime,
    acceptanceCriteria: row.acceptanceCriteria ?? [],
    recurrence: readTaskRecurrence(row.recurrence),
    scheduleSlots: slots.map((slot) => ({
      id: slot.id,
      startAt: slot.startAt.toISOString(),
      endAt: slot.endAt.toISOString(),
      retiredAt: toIso(slot.retiredAt),
    })),
    sectionId: row.sectionId,
    progressStageId: row.progressStageId,
    parentTaskId: row.parentTaskId,
    epicId: row.epicId,
    goalId,
    ownerId: row.ownerId,
    seriesId: row.seriesId,
    occurrenceKey: row.occurrenceKey,
    occurrenceAnchor: toIso(row.occurrenceAnchor),
    originSeriesId: row.originSeriesId,
    overriddenFields: row.overriddenFields ?? [],
    version: row.version,
    conflicts,
    position: row.position,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function mapCalendarEvent(row: CalendarEventRow): CalendarEvent {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    seriesEventId: row.seriesEventId,
    title: row.title,
    start: row.start.toISOString(),
    end: row.end.toISOString(),
    allDay: row.allDay,
    timeZone: row.timeZone,
    recurrence: readTaskRecurrence(row.recurrence),
    rawRrule: row.rawRrule,
    description: row.description,
    taskScope: row.taskScope ?? [],
    participants: row.participants ?? [],
    spaceId: row.spaceId,
    rsvpStatus: row.rsvpStatus,
    googleEventId: row.googleEventId,
    googleEtag: row.googleEtag,
    organizerSelf: row.organizerSelf,
    originalStart: toIso(row.originalStart),
    cancelled: row.cancelled,
    autoscaleMode: row.autoscaleMode,
    bufferBeforeMinutes: row.bufferBeforeMinutes,
    bufferAfterMinutes: row.bufferAfterMinutes,
    meetingUrl: row.meetingUrl,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function mapExecutionSession(
  row: ExecutionSessionRow,
  sessionTasks: ExecutionSession["tasks"],
): ExecutionSession {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    spaceId: row.spaceId,
    title: row.title,
    tasks: sessionTasks,
    startedAt: row.startedAt.toISOString(),
    endedAt: toIso(row.endedAt),
    duration: row.duration,
    executorType: row.executorType,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function mapExecutionQueueItem(
  row: ExecutionQueueRow,
  task: ExecutionQueueTask,
): ExecutionQueueItem {
  return {
    id: row.id,
    taskId: row.taskId,
    position: row.position,
    task,
  };
}

export function mapCalendarEventTemplate(
  row: CalendarEventTemplateRow,
): CalendarEventTemplate {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    spaceId: row.spaceId,
    title: row.title,
    durationMinutes: row.durationMinutes,
    description: row.description,
    taskScope: row.taskScope ?? [],
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

interface DocSummaryRow {
  id: string;
  workspaceId: string;
  spaceId: string;
  folderId: string | null;
  databaseId: string | null;
  properties: DocRow["properties"];
  type: DocRow["type"];
  docKey: string;
  title: string;
  body: unknown;
  createdAt: Date;
  updatedAt: Date;
}
