"use client";

import { useRouter } from "next/navigation";
import { formatEstimation, GOAL_TASK_LIMIT } from "@repo/api/todex";
import type { Epic, Space, Task } from "@repo/api/todex";

import { CloseIcon, LayersIcon, PlusIcon } from "@components/icons";
import { tasksUrlHelper } from "@/helpers/tasks-url.helper";
import { toast } from "@lib/toast";

import { SearchPicker } from "../search-picker";
import { StatusGlyph } from "../task-board.ui";
import { PRIORITY_DOT } from "../task-chips";
import { isClosedStatus, PRIORITY_LABEL } from "../task-helpers";
import {
  TaskCard,
  TaskLine,
  TaskLineNote,
  TaskTextButton,
} from "../task-section.ui";
import {
  groupByEpic,
  isLinkable,
  tasksToLink,
  type LinkedEpic,
} from "./goal-links";
import { goalProgress } from "./goal-progress";
import { GoalBar } from "./goal.ui";

/** Tasks linked to a goal, under their epics. */
export function GoalTasks({
  spaceId,
  tasks,
  epics,
  spaces,
  isLoading,
  linkedTaskIds,
  onChange,
}: GoalTasksProps) {
  const spaceById = new Map(spaces.map((space) => [space.id, space]));
  const linked = linkedTaskIds.flatMap(
    (taskId) => tasks.find((task) => task.id === taskId) ?? [],
  );
  const groups = groupByEpic(
    linked,
    new Map(epics.map((epic) => [epic.id, epic])),
  );

  function link(taskIds: string[]) {
    if (linkedTaskIds.length + taskIds.length > GOAL_TASK_LIMIT) {
      toast.error(`A goal can have at most ${GOAL_TASK_LIMIT} tasks`);
      return;
    }
    onChange([...linkedTaskIds, ...taskIds]);
  }

  function unlink(taskIds: string[]) {
    onChange(linkedTaskIds.filter((taskId) => !taskIds.includes(taskId)));
  }

  /** The goal's own Space comes first; other Spaces are named. */
  function bySpace<Item extends { spaceId: string }>(items: Item[]) {
    return items.toSorted(
      (left, right) =>
        Number(right.spaceId === spaceId) - Number(left.spaceId === spaceId),
    );
  }

  function otherSpaceName(itemSpaceId: string) {
    return itemSpaceId === spaceId
      ? ""
      : ` · ${spaceById.get(itemSpaceId)?.name ?? "Space"}`;
  }

  const linkableEpics = bySpace(epics).flatMap((epic) => {
    const count = tasksToLink(epic.id, tasks, linkedTaskIds).length;
    return count > 0 ? [{ epic, count }] : [];
  });

  return (
    <TaskCard
      label="Tasks & Epics"
      header={
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1 py-2">
          <h2 className="text-[15px] font-semibold leading-none">
            Tasks & Epics
          </h2>
          <span className="text-[13px] tabular-nums text-[#6f6f76]">
            {groups.epics.length} {groups.epics.length === 1 ? "epic" : "epics"}{" "}
            · {linked.length} {linked.length === 1 ? "task" : "tasks"}
          </span>
          <span className="ml-auto flex items-center gap-3.5">
            <SearchPicker
              trigger={
                <TaskTextButton>
                  <PlusIcon size={12} />
                  Link task
                </TaskTextButton>
              }
              hint="Link a task to this goal"
              placeholder="Search tasks…"
              emptyLabel="Nothing left to link"
              items={bySpace(
                tasks.filter((task) => isLinkable(task, linkedTaskIds)),
              ).map((task) => ({
                id: task.id,
                label: task.summary,
                detail: `${task.taskKey}${otherSpaceName(task.spaceId)}`,
                mark: <StatusGlyph status={task.status} />,
              }))}
              onSelect={(taskId) => link([taskId])}
            />
            <SearchPicker
              trigger={
                <TaskTextButton>
                  <LayersIcon size={12} />
                  Link epic
                </TaskTextButton>
              }
              hint="Linking an epic links all of its tasks"
              placeholder="Search epics…"
              emptyLabel="Nothing left to link"
              items={linkableEpics.map(({ epic, count }) => ({
                id: epic.id,
                label: epic.name,
                detail: `${count} ${count === 1 ? "task" : "tasks"}${otherSpaceName(epic.spaceId)}`,
                mark: <LayersIcon size={14} />,
              }))}
              onSelect={(epicId) =>
                link(tasksToLink(epicId, tasks, linkedTaskIds))
              }
            />
          </span>
        </div>
      }
    >
      {groups.epics.map((group) => (
        <EpicGroup
          key={group.epic.id}
          group={group}
          color={spaceById.get(group.epic.spaceId)?.color ?? "#a5a9b0"}
          onUnlink={unlink}
        />
      ))}
      {groups.loose.length > 0 ? (
        <>
          {groups.epics.length > 0 ? (
            <p className="flex min-h-9 items-center border-t border-[#222226] px-4 text-[13px] font-semibold">
              No epic
            </p>
          ) : null}
          {groups.loose.map((task) => (
            <LinkedTask key={task.id} task={task} onUnlink={unlink} />
          ))}
        </>
      ) : null}
      {linked.length === 0 ? (
        <TaskLineNote>
          {isLoading ? "Loading tasks…" : "No tasks or epics linked yet"}
        </TaskLineNote>
      ) : null}
    </TaskCard>
  );
}

function EpicGroup({ group, color, onUnlink }: EpicGroupProps) {
  const { epic, tasks } = group;
  const progress = goalProgress(tasks.map((task) => task.status));

  return (
    <>
      <div className="group flex min-h-[54px] items-center gap-3 border-t border-[#222226] bg-white/[0.015] px-4 first:border-t-0">
        <LayersIcon size={15} className="shrink-0 text-muted-foreground" />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="truncate text-[13.5px] font-medium">
            {epic.name}
          </span>
          <span className="text-xs tabular-nums text-muted-foreground">
            Epic · {progress.completedTasks} of {progress.totalTasks} tasks done
          </span>
        </div>
        <GoalBar
          percent={progress.progressPercent}
          color={color}
          className="hidden w-[90px] shrink-0 sm:block"
        />
        <button
          type="button"
          aria-label={`Unlink epic ${epic.name}`}
          title="Unlink epic"
          className="flex size-6 shrink-0 items-center justify-center rounded text-[#6f6f76] opacity-0 hover:text-foreground focus-visible:opacity-100 group-hover:opacity-100"
          onClick={() => onUnlink(tasks.map((task) => task.id))}
        >
          <CloseIcon size={12} />
        </button>
      </div>
      {tasks.map((task) => (
        <LinkedTask key={task.id} task={task} onUnlink={onUnlink} />
      ))}
    </>
  );
}

function LinkedTask({ task, onUnlink }: LinkedTaskProps) {
  const router = useRouter();
  return (
    <TaskLine
      lead={
        <>
          <StatusGlyph status={task.status} />
          <span className="text-xs tabular-nums text-[#6f6f76]">
            {task.taskKey}
          </span>
        </>
      }
      title={task.summary}
      done={isClosedStatus(task.status)}
      detail={
        <span className="flex items-center gap-2.5">
          <span
            title={PRIORITY_LABEL[task.priority]}
            className={`size-2 rounded-full ${PRIORITY_DOT[task.priority]}`}
          />
          {formatEstimation(task.estimation)}
        </span>
      }
      onOpen={() =>
        router.push(
          tasksUrlHelper.routing.buildBoardUrl(task.spaceId, task.taskKey),
        )
      }
      removeLabel={`Unlink ${task.taskKey}`}
      onRemove={() => onUnlink([task.id])}
    />
  );
}

interface GoalTasksProps {
  spaceId: string;
  tasks: Task[];
  epics: Epic[];
  spaces: Space[];
  isLoading: boolean;
  linkedTaskIds: string[];
  onChange: (linkedTaskIds: string[]) => void;
}

interface EpicGroupProps {
  group: LinkedEpic;
  color: string;
  onUnlink: (taskIds: string[]) => void;
}

interface LinkedTaskProps {
  task: Task;
  onUnlink: (taskIds: string[]) => void;
}
