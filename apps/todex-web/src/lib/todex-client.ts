import { httpClient } from "@repo/api/helpers";
import {
  ApplyProgressStageTemplateBodySchema,
  SpaceSectionSchema,
  SpaceProgressStageSchema,
  CalendarEventSchema,
  CalendarTaskLinkSchema,
  CalendarEventTemplateSchema,
  CounterDetailSchema,
  CounterSchema,
  CounterSectionSchema,
  CreateCounterBodySchema,
  CreateCounterSectionBodySchema,
  UpdateCounterSectionBodySchema,
  LinkCounterTaskBodySchema,
  SetCounterDayBodySchema,
  UpdateCounterBodySchema,
  CreateSpaceSectionBodySchema,
  CreateCalendarEventBodySchema,
  CreateCalendarEventTemplateBodySchema,
  CreateDocBodySchema,
  CreateGoalCommentBodySchema,
  GoalActivitySchema,
  GoalCommentSchema,
  DocDatabaseSchema,
  CreateDocDatabaseSchema,
  RenameDocDatabaseSchema,
  CreateDocDatabasePropertySchema,
  UpdateDocDatabasePropertySchema,
  UpdateDocDatabaseViewSchema,
  CreateDocFolderBodySchema,
  CreateEpicBodySchema,
  CreateRelationBodySchema,
  CreateSpaceFolderBodySchema,
  CreateSpaceBodySchema,
  CreateTaskBodySchema,
  DeleteDocFolderPreviewSchema,
  DocFolderSchema,
  DocSchema,
  DocSummarySchema,
  DocTaskSchema,
  CreateDocTemplateBodySchema,
  DocTemplateSchema,
  UpdateDocTemplateBodySchema,
  EpicDetailSchema,
  EpicSchema,
  EnqueueExecutionBodySchema,
  ExecuteTaskBodySchema,
  ExecutionActivitySchema,
  ExecutionCalendarSchema,
  ExecutionCurrentSchema,
  ExecutionSessionSchema,
  ExecutionStateSchema,
  ExecutionSuggestionSchema,
  FocusExecutionTaskBodySchema,
  ReorderExecutionQueueBodySchema,
  UpdateExecutionSessionBodySchema,
  GoogleCalendarIntegrationSchema,
  GooglePullResultSchema,
  BlockedTaskSchema,
  RelationNeighborSchema,
  TaskActivitySchema,
  SpaceDeletionPreviewSchema,
  SpaceFolderSchema,
  MoveTaskBodySchema,
  ReplaceSpaceProgressStagesBodySchema,
  SpaceDetailSchema,
  SpaceSchema,
  TaskCalendarRangeSchema,
  TaskReferenceSchema,
  CreateTaskReferenceBodySchema,
  TaskSchema,
  DeleteTaskBodySchema,
  UpdateSpaceSectionBodySchema,
  UpdateDocFolderBodySchema,
  UpdateSpaceFolderBodySchema,
  UpdateSpaceBodySchema,
  UpdateCalendarEventBodySchema,
  UpdateCalendarEventTemplateBodySchema,
  UpdateDocBodySchema,
  UpdateEpicBodySchema,
  UpdateTaskBodySchema,
  UpdateUserPreferencesBodySchema,
  UserPreferencesSchema,
  TimeDistributionSchema,
  UpdateTimeDistributionBodySchema,
  AutoscaleLockSchema,
  CreateAutoscaleLockBodySchema,
  TimeOverviewSchema,
  DayForDateSchema,
  UpdateDayOverrideBodySchema,
  RescalePreviewSchema,
  RescaleRequestSchema,
  RescaleApplyRequestSchema,
  RescaleUndoRequestSchema,
  WorkspaceMemberProfileSchema,
  WorkspaceSchema,
} from "@repo/api/todex";
import type { UpdateDocTemplateBody, CounterStatus } from "@repo/api/todex";
import { z } from "zod";

import { env } from "./env";

const AgentConversationSummarySchema = z.object({
  id: z.string(),
  title: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
  preview: z.string().nullable(),
});

const AgentConversationCreatedSchema = z.object({
  id: z.string(),
});

const AgentMessageSchema = z.object({
  id: z.string(),
  role: z.string(),
  content: z.string(),
  toolCalls: z.unknown().nullable(),
  toolCallId: z.string().nullable(),
  citations: z
    .array(
      z.object({
        url: z.string(),
        title: z.string(),
        snippet: z.string().optional(),
        publishedAt: z.string().optional(),
        startIndex: z.number().optional(),
        endIndex: z.number().optional(),
      }),
    )
    .nullable(),
  position: z.number(),
  jobId: z.string().nullable(),
  agentRunId: z.string().nullable(),
});

const AgentConversationSchema = z.object({
  id: z.string(),
  title: z.string().nullable(),
  messages: z.array(AgentMessageSchema),
});

const AgentJobAcceptedSchema = z.object({
  jobId: z.string(),
  conversationId: z.string(),
  status: z.string(),
});

const AgentJobSchema = z.object({
  id: z.string(),
  conversationId: z.string(),
  status: z.enum([
    "pending",
    "running",
    "awaiting_confirmation",
    "completed",
    "failed",
  ]),
  pendingToolCalls: z
    .array(
      z.object({
        id: z.string(),
        name: z.string(),
        arguments: z.unknown(),
        sources: z
          .array(
            z.object({
              url: z.string(),
              title: z.string(),
              startIndex: z.number().optional(),
              endIndex: z.number().optional(),
            }),
          )
          .optional(),
      }),
    )
    .default([]),
  errorCode: z.string().nullable(),
  errorMessage: z.string().nullable(),
  run: z
    .object({
      id: z.string(),
      attempt: z.number(),
      status: z.string(),
      outcomeText: z.string().nullable(),
      promptTokens: z.number().nullable(),
      completionTokens: z.number().nullable(),
      iterationCount: z.number(),
      errorCode: z.string().nullable(),
      errorMessage: z.string().nullable(),
    })
    .nullable(),
});

const WorkspaceListSchema = z.object({
  workspace: WorkspaceSchema,
  members: z.array(z.unknown()),
});

async function call<T>(
  method: "get" | "post" | "patch" | "put" | "delete",
  path: string,
  schema: z.ZodType<T>,
  body?: unknown,
): Promise<T> {
  const response = await httpClient[method]<unknown>({
    url: `${env.api.baseUrl}${path}`,
    body,
    withCredentials: true,
    headers: { "Content-Type": "application/json", Accept: "application/json" },
  });
  if (response.status >= 400) {
    throw new Error(
      readError(response.data) ?? `Request failed (${response.status})`,
    );
  }
  return schema.parse(response.data);
}

function readError(data: unknown): string | null {
  if (!data || typeof data !== "object" || !("message" in data)) return null;
  const message = data.message;
  if (typeof message === "string" && message.trim()) return message;
  if (Array.isArray(message)) {
    const text = message.filter((item) => typeof item === "string").join(", ");
    return text || null;
  }
  return null;
}

export const todexClient = {
  preferences: {
    get: () => call("get", "/v1/preferences", UserPreferencesSchema),
    update: (body: unknown) =>
      call(
        "patch",
        "/v1/preferences",
        UserPreferencesSchema,
        UpdateUserPreferencesBodySchema.parse(body),
      ),
  },
  workspaces: {
    list: () => call("get", "/v1/workspaces", WorkspaceListSchema),
    members: () =>
      call(
        "get",
        "/v1/workspaces/members",
        z.array(WorkspaceMemberProfileSchema),
      ),
  },
  spaceFolders: {
    list: () => call("get", "/v1/space-folders", z.array(SpaceFolderSchema)),
    create: (body: unknown) =>
      call(
        "post",
        "/v1/space-folders",
        SpaceFolderSchema,
        CreateSpaceFolderBodySchema.parse(body),
      ),
    update: (folderId: string, body: unknown) =>
      call(
        "patch",
        `/v1/space-folders/${folderId}`,
        SpaceFolderSchema,
        UpdateSpaceFolderBodySchema.parse(body),
      ),
    remove: (folderId: string) =>
      call(
        "delete",
        `/v1/space-folders/${folderId}`,
        z.object({ ok: z.boolean() }),
      ),
  },
  docFolders: {
    list: (spaceId?: string) =>
      call(
        "get",
        spaceId
          ? `/v1/doc-folders?spaceId=${encodeURIComponent(spaceId)}`
          : "/v1/doc-folders",
        z.array(DocFolderSchema),
      ),
    create: (body: unknown) =>
      call(
        "post",
        "/v1/doc-folders",
        DocFolderSchema,
        CreateDocFolderBodySchema.parse(body),
      ),
    update: (folderId: string, body: unknown) =>
      call(
        "patch",
        `/v1/doc-folders/${folderId}`,
        DocFolderSchema,
        UpdateDocFolderBodySchema.parse(body),
      ),
    deletePreview: (folderId: string) =>
      call(
        "get",
        `/v1/doc-folders/${folderId}/delete-preview`,
        DeleteDocFolderPreviewSchema,
      ),
    remove: (folderId: string) =>
      call(
        "delete",
        `/v1/doc-folders/${folderId}`,
        z.object({ ok: z.boolean() }),
      ),
  },
  docTemplates: {
    list: () => call("get", "/v1/doc-templates", z.array(DocTemplateSchema)),
    create: (body: z.input<typeof CreateDocTemplateBodySchema>) =>
      call(
        "post",
        "/v1/doc-templates",
        DocTemplateSchema,
        CreateDocTemplateBodySchema.parse(body),
      ),
    update: (templateId: string, body: UpdateDocTemplateBody) =>
      call(
        "patch",
        `/v1/doc-templates/${templateId}`,
        DocTemplateSchema,
        UpdateDocTemplateBodySchema.parse(body),
      ),
    remove: (templateId: string) =>
      call(
        "delete",
        `/v1/doc-templates/${templateId}`,
        z.object({ ok: z.boolean() }),
      ),
  },
  relations: {
    blockedTasks: () =>
      call("get", "/v1/relations/blocked-tasks", z.array(BlockedTaskSchema)),
    list: (entityType: string, entityId: string) =>
      call(
        "get",
        `/v1/relations?entityType=${encodeURIComponent(entityType)}&entityId=${encodeURIComponent(entityId)}`,
        z.array(RelationNeighborSchema),
      ),
    create: (body: unknown) =>
      call(
        "post",
        "/v1/relations",
        z.object({ id: z.string(), kind: z.string() }),
        CreateRelationBodySchema.parse(body),
      ),
    remove: (relationId: string) =>
      call(
        "delete",
        `/v1/relations/${relationId}`,
        z.object({ ok: z.boolean() }),
      ),
  },
  spaces: {
    list: () => call("get", "/v1/spaces", z.array(SpaceSchema)),
    create: (body: unknown) =>
      call(
        "post",
        "/v1/spaces",
        SpaceSchema,
        CreateSpaceBodySchema.parse(body),
      ),
    update: (spaceId: string, body: unknown) =>
      call(
        "patch",
        `/v1/spaces/${spaceId}`,
        SpaceSchema,
        UpdateSpaceBodySchema.parse(body),
      ),
    remove: (spaceId: string) =>
      call("delete", `/v1/spaces/${spaceId}`, z.object({ ok: z.boolean() })),
    ensureInbox: () => call("post", "/v1/spaces/ensure-inbox", SpaceSchema),
    deletionPreview: (spaceId: string) =>
      call(
        "get",
        `/v1/spaces/${spaceId}/deletion-preview`,
        SpaceDeletionPreviewSchema,
      ),
    get: (spaceId: string) =>
      call("get", `/v1/spaces/${spaceId}`, SpaceDetailSchema),
    createSection: (spaceId: string, body: unknown) =>
      call(
        "post",
        `/v1/spaces/${spaceId}/sections`,
        SpaceSectionSchema,
        CreateSpaceSectionBodySchema.parse(body),
      ),
    updateSection: (spaceId: string, sectionId: string, body: unknown) =>
      call(
        "patch",
        `/v1/spaces/${spaceId}/sections/${sectionId}`,
        SpaceSectionSchema,
        UpdateSpaceSectionBodySchema.parse(body),
      ),
    removeSection: (spaceId: string, sectionId: string) =>
      call(
        "delete",
        `/v1/spaces/${spaceId}/sections/${sectionId}`,
        z.object({ ok: z.boolean() }),
      ),
    replaceProgressStages: (spaceId: string, body: unknown) =>
      call(
        "put",
        `/v1/spaces/${spaceId}/progress-stages`,
        z.array(SpaceProgressStageSchema),
        ReplaceSpaceProgressStagesBodySchema.parse(body),
      ),
    applyProgressStageTemplate: (spaceId: string, body: unknown) =>
      call(
        "post",
        `/v1/spaces/${spaceId}/progress-stages/apply`,
        z.array(SpaceProgressStageSchema),
        ApplyProgressStageTemplateBodySchema.parse(body),
      ),
  },
  epics: {
    list: (spaceId: string) =>
      call("get", `/v1/spaces/${spaceId}/epics`, z.array(EpicSchema)),
    create: (spaceId: string, body: unknown) =>
      call(
        "post",
        `/v1/spaces/${spaceId}/epics`,
        EpicSchema,
        CreateEpicBodySchema.parse(body),
      ),
    get: (epicId: string) =>
      call("get", `/v1/epics/${epicId}`, EpicDetailSchema),
    update: (epicId: string, body: unknown) =>
      call(
        "patch",
        `/v1/epics/${epicId}`,
        EpicSchema,
        UpdateEpicBodySchema.parse(body),
      ),
    remove: (epicId: string) =>
      call("delete", `/v1/epics/${epicId}`, z.object({ ok: z.boolean() })),
  },
  tasks: {
    activity: (taskId: string) =>
      call("get", `/v1/tasks/${taskId}/activity`, TaskActivitySchema),
    list: ((
      query: { spaceId: string } | { scheduleFrom: string; scheduleTo: string },
    ) => {
      if ("spaceId" in query) {
        const searchParams = new URLSearchParams({ spaceId: query.spaceId });
        return call(
          "get",
          `/v1/tasks?${searchParams.toString()}`,
          z.array(TaskSchema),
        );
      }
      const searchParams = new URLSearchParams({
        scheduleFrom: query.scheduleFrom,
        scheduleTo: query.scheduleTo,
      });
      return call(
        "get",
        `/v1/tasks?${searchParams.toString()}`,
        TaskCalendarRangeSchema,
      );
    }) as {
      (query: { spaceId: string }): Promise<z.infer<typeof TaskSchema>[]>;
      (query: {
        scheduleFrom: string;
        scheduleTo: string;
      }): Promise<z.infer<typeof TaskCalendarRangeSchema>>;
    },
    create: (body: unknown) =>
      call("post", "/v1/tasks", TaskSchema, CreateTaskBodySchema.parse(body)),
    update: (taskId: string, body: unknown) =>
      call(
        "patch",
        `/v1/tasks/${taskId}`,
        TaskSchema,
        UpdateTaskBodySchema.parse(body),
      ),
    move: (taskId: string, body: unknown) =>
      call(
        "post",
        `/v1/tasks/${taskId}/move`,
        TaskSchema,
        MoveTaskBodySchema.parse(body),
      ),
    remove: (taskId: string, body: unknown) =>
      call(
        "delete",
        `/v1/tasks/${taskId}`,
        z.object({ ok: z.boolean() }),
        DeleteTaskBodySchema.parse(body),
      ),
    references: {
      list: (taskId: string) =>
        call(
          "get",
          `/v1/tasks/${taskId}/references`,
          z.array(TaskReferenceSchema),
        ),
      create: (taskId: string, body: unknown) =>
        call(
          "post",
          `/v1/tasks/${taskId}/references`,
          TaskReferenceSchema,
          CreateTaskReferenceBodySchema.parse(body),
        ),
      remove: (taskId: string, referenceId: string) =>
        call(
          "delete",
          `/v1/tasks/${taskId}/references/${referenceId}`,
          z.object({ ok: z.boolean() }),
        ),
    },
  },
  counters: {
    list: (status: CounterStatus, until: string) =>
      call(
        "get",
        `/v1/counters?${new URLSearchParams({ status, until })}`,
        z.array(CounterSchema),
      ),
    get: (counterId: string, until: string, month: string) =>
      call(
        "get",
        `/v1/counters/${counterId}?${new URLSearchParams({ until, month })}`,
        CounterDetailSchema,
      ),
    create: (body: unknown) =>
      call(
        "post",
        "/v1/counters",
        CounterDetailSchema,
        CreateCounterBodySchema.parse(body),
      ),
    update: (counterId: string, body: unknown) =>
      call(
        "patch",
        `/v1/counters/${counterId}`,
        CounterDetailSchema,
        UpdateCounterBodySchema.parse(body),
      ),
    archive: (counterId: string) =>
      call("post", `/v1/counters/${counterId}/archive`, CounterDetailSchema),
    restore: (counterId: string) =>
      call("post", `/v1/counters/${counterId}/restore`, CounterDetailSchema),
    setDay: (counterId: string, date: string, body: unknown) =>
      call(
        "put",
        `/v1/counters/${counterId}/days/${date}`,
        CounterSchema,
        SetCounterDayBodySchema.parse(body),
      ),
    removeOccurrence: (counterId: string, occurrenceId: string) =>
      call(
        "delete",
        `/v1/counters/${counterId}/occurrences/${occurrenceId}`,
        CounterSchema,
      ),
    addLink: (counterId: string, taskId: string) =>
      call(
        "post",
        `/v1/counters/${counterId}/links`,
        CounterDetailSchema,
        LinkCounterTaskBodySchema.parse({ taskId }),
      ),
    removeLink: (counterId: string, linkId: string) =>
      call(
        "delete",
        `/v1/counters/${counterId}/links/${linkId}`,
        CounterDetailSchema,
      ),
  },
  counterSections: {
    list: () =>
      call("get", "/v1/counter-sections", z.array(CounterSectionSchema)),
    create: (body: unknown) =>
      call(
        "post",
        "/v1/counter-sections",
        CounterSectionSchema,
        CreateCounterSectionBodySchema.parse(body),
      ),
    update: (sectionId: string, body: unknown) =>
      call(
        "patch",
        `/v1/counter-sections/${sectionId}`,
        CounterSectionSchema,
        UpdateCounterSectionBodySchema.parse(body),
      ),
    remove: (sectionId: string) =>
      call(
        "delete",
        `/v1/counter-sections/${sectionId}`,
        z.object({ ok: z.boolean() }),
      ),
  },
  execution: {
    state: () => call("get", "/v1/execution", ExecutionStateSchema),
    sessions: () =>
      call("get", "/v1/execution/sessions", z.array(ExecutionSessionSchema)),
    activity: (query: {
      from: string;
      to: string;
      timeZone: string;
      spaceId?: string;
    }) => {
      const params = new URLSearchParams({
        from: query.from,
        to: query.to,
        timeZone: query.timeZone,
      });
      if (query.spaceId) params.set("spaceId", query.spaceId);
      return call(
        "get",
        `/v1/execution/activity?${params}`,
        ExecutionActivitySchema,
      );
    },
    calendar: (query: { from: string; to: string; timeZone: string }) => {
      const params = new URLSearchParams(query);
      return call(
        "get",
        `/v1/execution/calendar?${params}`,
        ExecutionCalendarSchema,
      );
    },
    updateSession: (sessionId: string, body: unknown) =>
      call(
        "patch",
        `/v1/execution/sessions/${sessionId}`,
        z.array(ExecutionSessionSchema),
        UpdateExecutionSessionBodySchema.parse(body),
      ),
    deleteSession: (sessionId: string) =>
      call(
        "delete",
        `/v1/execution/sessions/${sessionId}`,
        z.object({ ok: z.literal(true) }),
      ),
    suggestions: (includeDone = false) =>
      call(
        "get",
        `/v1/execution/suggestions${includeDone ? "?includeDone=true" : ""}`,
        z.array(ExecutionSuggestionSchema),
      ),
    preview: (body: unknown) =>
      call(
        "post",
        "/v1/execution/preview",
        z.array(ExecutionCurrentSchema),
        ExecuteTaskBodySchema.parse(body),
      ),
    execute: (body: unknown) =>
      call(
        "post",
        "/v1/execution/execute",
        ExecutionStateSchema,
        ExecuteTaskBodySchema.parse(body),
      ),
    enqueue: (body: unknown) =>
      call(
        "post",
        "/v1/execution/queue",
        ExecutionStateSchema,
        EnqueueExecutionBodySchema.parse(body),
      ),
    removeQueued: (taskId: string) =>
      call("delete", `/v1/execution/queue/${taskId}`, ExecutionStateSchema),
    reorder: (body: unknown) =>
      call(
        "post",
        "/v1/execution/queue/reorder",
        ExecutionStateSchema,
        ReorderExecutionQueueBodySchema.parse(body),
      ),
    focus: (body: unknown) =>
      call(
        "post",
        "/v1/execution/focus",
        ExecutionStateSchema,
        FocusExecutionTaskBodySchema.parse(body),
      ),
    track: (body: unknown) =>
      call(
        "post",
        "/v1/execution/track",
        ExecutionStateSchema,
        FocusExecutionTaskBodySchema.parse(body),
      ),
    addTask: (body: unknown) =>
      call(
        "post",
        "/v1/execution/tasks",
        ExecutionStateSchema,
        FocusExecutionTaskBodySchema.parse(body),
      ),
    release: (body: unknown) =>
      call(
        "post",
        "/v1/execution/release",
        ExecutionStateSchema,
        FocusExecutionTaskBodySchema.parse(body),
      ),
    pause: () => call("post", "/v1/execution/pause", ExecutionStateSchema),
    resume: () => call("post", "/v1/execution/resume", ExecutionStateSchema),
    complete: () =>
      call("post", "/v1/execution/complete", ExecutionStateSchema),
  },
  docDatabases: {
    create: (body: unknown) =>
      call(
        "post",
        "/v1/doc-databases",
        DocDatabaseSchema,
        CreateDocDatabaseSchema.parse(body),
      ),
    get: (id: string) =>
      call(
        "get",
        `/v1/doc-databases/${encodeURIComponent(id)}`,
        DocDatabaseSchema,
      ),
    rename: (id: string, body: unknown) =>
      call(
        "patch",
        `/v1/doc-databases/${encodeURIComponent(id)}`,
        DocDatabaseSchema,
        RenameDocDatabaseSchema.parse(body),
      ),
    addProperty: (id: string, body: unknown) =>
      call(
        "post",
        `/v1/doc-databases/${encodeURIComponent(id)}/properties`,
        DocDatabaseSchema,
        CreateDocDatabasePropertySchema.parse(body),
      ),
    updateProperty: (id: string, propertyId: string, body: unknown) =>
      call(
        "patch",
        `/v1/doc-databases/${encodeURIComponent(id)}/properties/${encodeURIComponent(propertyId)}`,
        DocDatabaseSchema,
        UpdateDocDatabasePropertySchema.parse(body),
      ),
    deleteProperty: (id: string, propertyId: string) =>
      call(
        "delete",
        `/v1/doc-databases/${encodeURIComponent(id)}/properties/${encodeURIComponent(propertyId)}`,
        DocDatabaseSchema,
      ),
    remove: (id: string) =>
      call("delete", `/v1/doc-databases/${id}`, z.object({ ok: z.boolean() })),
    addDoc: (id: string) =>
      call(
        "post",
        `/v1/doc-databases/${encodeURIComponent(id)}/docs`,
        DocDatabaseSchema,
      ),
    updateView: (id: string, body: unknown) =>
      call(
        "patch",
        `/v1/doc-databases/${encodeURIComponent(id)}/view`,
        DocDatabaseSchema,
        UpdateDocDatabaseViewSchema.parse(body),
      ),
  },
  docs: {
    list: (query?: {
      type?: "common" | "goal";
      spaceId?: string;
      folderId?: string;
      databaseId?: string;
    }) => {
      const searchParams = new URLSearchParams();
      if (query?.type) searchParams.set("type", query.type);
      if (query?.spaceId) searchParams.set("spaceId", query.spaceId);
      if (query?.folderId) searchParams.set("folderId", query.folderId);
      if (query?.databaseId) searchParams.set("databaseId", query.databaseId);
      const suffix = searchParams.size > 0 ? `?${searchParams}` : "";
      return call("get", `/v1/docs${suffix}`, z.array(DocSummarySchema));
    },
    get: (docId: string) => call("get", `/v1/docs/${docId}`, DocSchema),
    create: (body: unknown) =>
      call("post", "/v1/docs", DocSchema, CreateDocBodySchema.parse(body)),
    update: (docId: string, body: unknown) =>
      call(
        "patch",
        `/v1/docs/${docId}`,
        DocSchema,
        UpdateDocBodySchema.parse(body),
      ),
    remove: (docId: string) =>
      call("delete", `/v1/docs/${docId}`, z.object({ ok: z.boolean() })),
    tasks: (docId: string) =>
      call("get", `/v1/docs/${docId}/tasks`, z.array(DocTaskSchema)),
    /** Goals only. */
    activity: (goalId: string) =>
      call("get", `/v1/docs/${goalId}/activity`, z.array(GoalActivitySchema)),
    comment: (goalId: string, text: string) =>
      call(
        "post",
        `/v1/docs/${goalId}/comments`,
        GoalCommentSchema,
        CreateGoalCommentBodySchema.parse({ text }),
      ),
    removeComment: (goalId: string, commentId: string) =>
      call(
        "delete",
        `/v1/docs/${goalId}/comments/${commentId}`,
        z.object({ ok: z.boolean() }),
      ),
  },
  agent: {
    conversations: {
      list: () =>
        call(
          "get",
          "/v1/agent/conversations",
          z.array(AgentConversationSummarySchema),
        ),
      create: () =>
        call("post", "/v1/agent/conversations", AgentConversationCreatedSchema),
      get: (conversationId: string) =>
        call(
          "get",
          `/v1/agent/conversations/${conversationId}`,
          AgentConversationSchema,
        ),
      remove: (conversationId: string) =>
        call(
          "delete",
          `/v1/agent/conversations/${conversationId}`,
          z.object({ ok: z.boolean() }),
        ),
      postMessage: (
        conversationId: string,
        message: string,
        mode: "execute" | "ask" = "execute",
        webResearch = false,
        focal?: { focalType: "task" | "doc"; focalId: string },
      ) =>
        call(
          "post",
          `/v1/agent/conversations/${conversationId}/messages`,
          AgentJobAcceptedSchema,
          {
            message,
            mode,
            webResearch,
            ...(focal ?? {}),
          },
        ),
    },
    jobs: {
      get: (jobId: string) =>
        call("get", `/v1/agent/jobs/${jobId}`, AgentJobSchema),
      confirm: (jobId: string, decision: "approve" | "reject" | "allow") =>
        call("post", `/v1/agent/jobs/${jobId}/confirmation`, z.unknown(), {
          decision,
        }),
    },
  },
  calendar: {
    autoscaleLocks: {
      list: () =>
        call(
          "get",
          "/v1/calendar/autoscale-locks",
          z.array(AutoscaleLockSchema),
        ),
      create: (eventId: string, body: unknown) =>
        call(
          "post",
          `/v1/calendar/autoscale-locks/${eventId}`,
          AutoscaleLockSchema,
          CreateAutoscaleLockBodySchema.parse(body),
        ),
      remove: (lockId: string) =>
        call(
          "delete",
          `/v1/calendar/autoscale-locks/${lockId}`,
          z.object({ ok: z.boolean() }),
        ),
    },
    days: {
      get: (date: string, timeZone?: string) =>
        call(
          "get",
          `/v1/calendar/days/${date}${timeZone ? `?${new URLSearchParams({ timeZone })}` : ""}`,
          DayForDateSchema,
        ),
      /** With a time zone, that day's anchor events move to the new start and end. */
      update: (date: string, body: unknown, timeZone?: string) =>
        call(
          "put",
          `/v1/calendar/days/${date}${timeZone ? `?${new URLSearchParams({ timeZone })}` : ""}`,
          DayForDateSchema,
          UpdateDayOverrideBodySchema.parse(body),
        ),
    },
    autoscale: {
      preview: (body: unknown) =>
        call(
          "post",
          "/v1/calendar/autoscale/preview",
          RescalePreviewSchema,
          RescaleRequestSchema.parse(body),
        ),
      apply: (body: unknown) =>
        call(
          "post",
          "/v1/calendar/autoscale/apply",
          RescalePreviewSchema,
          RescaleApplyRequestSchema.parse(body),
        ),
      undo: (body: unknown) =>
        call(
          "post",
          "/v1/calendar/autoscale/undo",
          z.unknown(),
          RescaleUndoRequestSchema.parse(body),
        ),
    },
    overview: (query: { from: string; to: string; timeZone: string }) =>
      call(
        "get",
        `/v1/calendar/overview?${new URLSearchParams(query).toString()}`,
        TimeOverviewSchema,
      ),
    distribution: {
      get: () =>
        call("get", "/v1/calendar/distribution", TimeDistributionSchema),
      update: (body: unknown) =>
        call(
          "put",
          "/v1/calendar/distribution",
          TimeDistributionSchema,
          UpdateTimeDistributionBodySchema.parse(body),
        ),
    },
    events: {
      list: (query: { from: string; to: string; spaceIds?: string[] }) => {
        const search = new URLSearchParams({
          from: query.from,
          to: query.to,
        });
        for (const spaceId of query.spaceIds ?? []) {
          search.append("spaceId", spaceId);
        }
        return call(
          "get",
          `/v1/calendar/events?${search.toString()}`,
          z.array(CalendarEventSchema),
        );
      },
      get: (eventId: string) =>
        call("get", `/v1/calendar/events/${eventId}`, CalendarEventSchema),
      taskLinks: () =>
        call(
          "get",
          "/v1/calendar/events/task-links",
          z.array(CalendarTaskLinkSchema),
        ),
      create: (body: unknown) =>
        call(
          "post",
          "/v1/calendar/events",
          CalendarEventSchema,
          CreateCalendarEventBodySchema.parse(body),
        ),
      update: (eventId: string, body: unknown) =>
        call(
          "patch",
          `/v1/calendar/events/${eventId}`,
          CalendarEventSchema,
          UpdateCalendarEventBodySchema.parse(body),
        ),
      remove: (
        eventId: string,
        query?: {
          scope?: "instance" | "series";
          originalStart?: string;
          notifyGuests?: boolean;
        },
      ) => {
        const search = new URLSearchParams();
        if (query?.scope) search.set("scope", query.scope);
        if (query?.notifyGuests) search.set("notifyGuests", "true");
        if (query?.originalStart)
          search.set("originalStart", query.originalStart);
        const suffix = search.size > 0 ? `?${search}` : "";
        return call(
          "delete",
          `/v1/calendar/events/${eventId}${suffix}`,
          z.object({ ok: z.boolean() }),
        );
      },
    },
    templates: {
      list: () =>
        call(
          "get",
          "/v1/calendar/templates",
          z.array(CalendarEventTemplateSchema),
        ),
      create: (body: unknown) =>
        call(
          "post",
          "/v1/calendar/templates",
          CalendarEventTemplateSchema,
          CreateCalendarEventTemplateBodySchema.parse(body),
        ),
      update: (templateId: string, body: unknown) =>
        call(
          "patch",
          `/v1/calendar/templates/${templateId}`,
          CalendarEventTemplateSchema,
          UpdateCalendarEventTemplateBodySchema.parse(body),
        ),
      remove: (templateId: string) =>
        call(
          "delete",
          `/v1/calendar/templates/${templateId}`,
          z.object({ ok: z.boolean() }),
        ),
    },
    google: {
      status: () =>
        call("get", "/v1/calendar/google", GoogleCalendarIntegrationSchema),
      sync: () =>
        call(
          "post",
          "/v1/calendar/google/sync",
          GoogleCalendarIntegrationSchema,
        ),
      pull: () =>
        call("post", "/v1/calendar/google/pull", GooglePullResultSchema),
      disconnect: () =>
        call("delete", "/v1/calendar/google", GoogleCalendarIntegrationSchema),
    },
  },
};
