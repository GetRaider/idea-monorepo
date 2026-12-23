"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { RelationEntityType } from "@repo/api/todex";
import type { RelationNeighbor, TaskActivity } from "@repo/api/todex";

import { tasksUrlHelper } from "@/helpers/tasks-url.helper";
import {
  CalendarIcon,
  FileTextIcon,
  LayersIcon,
  PlayIcon,
  BoltIcon,
} from "@components/icons";
import { formatDayAndTime } from "@lib/time-format";
import { todexClient } from "@lib/todex-client";
import { useTimeFormat } from "@lib/use-time-format";

import { formatDuration } from "../execution/execution-time";
import { StatusGlyph } from "./task-board.ui";
import {
  TaskCard,
  TaskLine,
  TaskLineIcon,
  TaskLineNote,
  TaskTabs,
} from "./task-section.ui";
import { useOpenTask } from "./use-open-task";
import { useTaskRelations } from "./use-task-relations";

/** What happened on the task, one tab per source. */
export function TaskActivityCard({ taskId }: { taskId: string }) {
  const [tab, setTab] = useState<string>("Execution sessions");
  const { data: activity, isError } = useTaskActivity(taskId);
  const { mentions } = useTaskRelations(taskId);

  return (
    <TaskCard
      header={
        <TaskTabs
          label="Activity"
          active={tab}
          onChange={setTab}
          tabs={[
            { id: "Comments", disabledReason: COMING_SOON },
            { id: "Execution sessions", count: activity?.sessions.length },
            { id: "Agent runs", count: activity?.agentReports.length },
            { id: "Attachments", disabledReason: COMING_SOON },
            { id: "Mentioned in", count: mentions?.length },
            { id: "History", disabledReason: COMING_SOON },
          ]}
        />
      }
    >
      <div role="tabpanel" aria-label={tab}>
        {tab === "Mentioned in" ? (
          <TaskMentions taskId={taskId} />
        ) : isError ? (
          <TaskLineNote>Could not load activity</TaskLineNote>
        ) : activity ? (
          <ActivityLines
            items={activityItems(activity).filter(
              (item) =>
                item.kind === (tab === "Agent runs" ? "run" : "session"),
            )}
            empty={
              tab === "Agent runs" ? "No agent runs yet" : "No sessions yet"
            }
          />
        ) : null}
      </div>
    </TaskCard>
  );
}

export function TaskLatestActivity({ taskId }: { taskId: string }) {
  const { data: activity, isError } = useTaskActivity(taskId);

  if (isError) return <TaskLineNote>Could not load activity</TaskLineNote>;
  if (!activity) return null;
  return (
    <ActivityLines
      items={activityItems(activity).slice(0, LATEST_COUNT)}
      empty="No activity yet"
    />
  );
}

function ActivityLines({ items, empty }: ActivityLinesProps) {
  const timeFormat = useTimeFormat();

  if (items.length === 0) return <TaskLineNote>{empty}</TaskLineNote>;
  return items.map((item) => (
    <TaskLine
      key={item.id}
      lead={
        <TaskLineIcon>
          {item.kind === "run" ? (
            <BoltIcon size={14} />
          ) : (
            <PlayIcon size={14} />
          )}
        </TaskLineIcon>
      }
      title={item.title}
      detail={`${item.detail} · ${formatDayAndTime(new Date(item.at), timeFormat)}`}
    />
  ));
}

function TaskMentions({ taskId }: { taskId: string }) {
  const router = useRouter();
  const openTask = useOpenTask();
  const { mentions, isError } = useTaskRelations(taskId);

  function open(mention: RelationNeighbor) {
    if (mention.task) {
      openTask({
        id: mention.entityId,
        taskKey: mention.task.taskKey,
        spaceId: mention.spaceId,
      });
      return;
    }
    const href = mentionSourceHref(mention);
    if (href) router.push(href);
  }

  if (isError) return <TaskLineNote>Could not load mentions</TaskLineNote>;
  if (mentions?.length === 0)
    return <TaskLineNote>Not mentioned anywhere</TaskLineNote>;
  return mentions?.map((mention) => (
    <TaskLine
      key={mention.id}
      lead={<MentionIcon mention={mention} />}
      title={mention.title || "Untitled"}
      detail={mention.spaceName ?? undefined}
      onOpen={() => open(mention)}
    />
  ));
}

function MentionIcon({ mention }: { mention: RelationNeighbor }) {
  if (mention.task) return <StatusGlyph status={mention.task.status} />;
  if (mention.entityType === RelationEntityType.EVENT)
    return <CalendarIcon size={14} />;
  if (mention.entityType === RelationEntityType.EPIC)
    return <LayersIcon size={14} />;
  return <FileTextIcon size={14} />;
}

function useTaskActivity(taskId: string) {
  return useQuery({
    queryKey: ["task-activity", taskId],
    queryFn: () => todexClient.tasks.activity(taskId),
  });
}

function activityItems(activity: TaskActivity): ActivityItem[] {
  return [
    ...activity.sessions.map((session) => ({
      id: session.id,
      kind: "session" as const,
      title: session.title,
      detail: formatDuration(session.seconds),
      at: session.startedAt,
    })),
    ...activity.agentReports.map((report) => ({
      id: report.id,
      kind: "run" as const,
      title: report.summary,
      detail: OUTCOME_LABEL[report.outcome],
      at: report.createdAt,
    })),
  ].sort((left, right) => Date.parse(right.at) - Date.parse(left.at));
}

function mentionSourceHref(mention: RelationNeighbor) {
  if (mention.entityType === RelationEntityType.DOC)
    return `/knowledge/${mention.entityId}`;
  if (mention.entityType === RelationEntityType.EVENT)
    return `/calendar/events/${mention.entityId}`;
  if (mention.entityType === RelationEntityType.EPIC && mention.spaceId)
    return tasksUrlHelper.routing.buildEpicUrl(
      mention.spaceId,
      mention.entityId,
    );
  return null;
}

const COMING_SOON = "Coming soon";
const LATEST_COUNT = 4;

const OUTCOME_LABEL: Record<
  TaskActivity["agentReports"][number]["outcome"],
  string
> = {
  implemented: "Implemented",
  blocked: "Blocked",
  partial: "Partly done",
};

interface ActivityItem {
  id: string;
  kind: "session" | "run";
  title: string;
  detail: string;
  at: string;
}

interface ActivityLinesProps {
  items: ActivityItem[];
  empty: string;
}
