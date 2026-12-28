import {
  pointerWithin,
  type Collision,
  type CollisionDetection,
  type DroppableContainer,
} from "@dnd-kit/core";
import { TaskStatus } from "@repo/api/todex";
import type { Task } from "@repo/api/todex";

import {
  resolveCombinedOpenDrop,
  sameBoardDropIndex,
  type BoardDropNode,
} from "./task-helpers";

export function boardDropId(drop: BoardDropData & { taskId?: string }): string {
  const board = drop.spaceId ? `${drop.spaceId}:` : "";
  if (drop.kind === "row" && drop.taskId)
    return `drop-row:${board}${drop.taskId}`;
  const index = drop.index == null ? "end" : String(drop.index);
  const section = drop.combined ?? drop.status;
  return `drop:${board}${drop.kind}:${section}:${index}`;
}

/**
 * Follows the pointer, not the dragged card, which is wider than a collapsed
 * column. Between zones the nearest one takes the drop.
 */
export const boardCollisionDetection: CollisionDetection = (args) => {
  const within = pointerWithin(args);
  const hits = within.length > 0 ? within : nearestZone(args);
  const epicHits = hits.filter(
    (hit) => dropData(args, hit.id)?.kind === "epic",
  );
  if (epicHits.length > 0) return [closestToPointer(args, epicHits)];
  const gaps = hits.filter((hit) => dropData(args, hit.id)?.kind === "gap");
  const pool = gaps.length > 0 ? gaps : hits;
  if (pool.length === 0) return [];
  return [pastCardMiddle(args, closestToPointer(args, pool))];
};

/** A combined list section keeps the status of a task it already holds. */
export function dropStatus(
  status: Task["status"],
  drop: Pick<BoardDropData, "status" | "combined">,
): Task["status"] {
  if (drop.combined && COMBINED_STATUSES[drop.combined].includes(status)) {
    return status;
  }
  return drop.status;
}

/**
 * The moves a drop inside one Space asks for, in the order to send them; the
 * tasks end up next to each other. Without reordering the shown order is not
 * the saved one, so only the status is sent.
 */
export function resolveTaskDrops({
  tasks,
  drop,
  columns,
  reorderEnabled,
}: {
  tasks: Pick<Task, "id" | "spaceId" | "status">[];
  drop: BoardDropData;
  columns: Record<Task["status"], BoardDropNode[]>;
  reorderEnabled: boolean;
}): TaskDropMove[] {
  const [first, ...rest] = tasks;
  const dropIndex = drop.index;
  if (!first) return [];
  if (!reorderEnabled || dropIndex == null) {
    return tasks.flatMap((task) => {
      const status = dropStatus(task.status, drop);
      return status === task.status ? [] : [{ taskId: task.id, status }];
    });
  }
  const { spaceId } = first;
  const inSpace = (status: Task["status"]) =>
    columns[status].filter((node) => node.spaceId === spaceId);
  const { status, index } =
    drop.combined === "open"
      ? resolveCombinedOpenDrop(
          inSpace(TaskStatus.TODO),
          inSpace(TaskStatus.IN_PROGRESS),
          first.id,
          spaceId,
          dropIndex,
        )
      : {
          status: drop.status,
          index: sameBoardDropIndex(
            inSpace(drop.status),
            first.id,
            spaceId,
            dropIndex,
          ),
        };
  const moves: TaskDropMove[] = [];
  let destination = inSpace(status);

  function place(task: Pick<Task, "id" | "status">, nextIndex: number) {
    const currentIndex = destination.findIndex((node) => node.id === task.id);
    if (task.status !== status || nextIndex !== currentIndex) {
      moves.push({ taskId: task.id, status, index: nextIndex });
    }
    destination = destination.filter((node) => node.id !== task.id);
    destination.splice(nextIndex, 0, { id: task.id, spaceId });
  }

  place(first, index);
  let previousId = first.id;
  for (const task of rest) {
    const afterPrevious =
      destination.findIndex((node) => node.id === previousId) + 1;
    place(
      task,
      sameBoardDropIndex(destination, task.id, spaceId, afterPrevious),
    );
    previousId = task.id;
  }
  return moves;
}

function closestToPointer(
  args: Parameters<CollisionDetection>[0],
  hits: Collision[],
): Collision {
  const pointer = args.pointerCoordinates;
  const first = hits[0];
  if (!pointer || !first || hits.length === 1) return first!;
  let closest = first;
  let closestDistance = Number.POSITIVE_INFINITY;
  for (const hit of hits) {
    const rect = args.droppableRects.get(hit.id);
    if (!rect) continue;
    const distance = Math.abs(pointer.y - (rect.top + rect.height / 2));
    if (distance < closestDistance) {
      closest = hit;
      closestDistance = distance;
    }
  }
  return closest;
}

function nearestZone(args: Parameters<CollisionDetection>[0]): Collision[] {
  const pointer = args.pointerCoordinates;
  if (!pointer) return [];
  let nearest: DroppableContainer | null = null;
  let nearestDistance = NEAREST_ZONE_REACH;
  for (const container of args.droppableContainers) {
    const rect = args.droppableRects.get(container.id);
    const data = container.data.current as BoardDropData | undefined;
    if (!rect || data?.type !== "reorder" || data.kind === "epic") continue;
    const distance = Math.hypot(
      Math.max(rect.left - pointer.x, 0, pointer.x - rect.right),
      Math.max(rect.top - pointer.y, 0, pointer.y - rect.bottom),
    );
    if (distance >= nearestDistance) continue;
    nearest = container;
    nearestDistance = distance;
  }
  return nearest ? [{ id: nearest.id }] : [];
}

/** The lower half of a card stands for the place after it. */
function pastCardMiddle(
  args: Parameters<CollisionDetection>[0],
  hit: Collision,
): Collision {
  const data = dropData(args, hit.id);
  const rect = args.droppableRects.get(hit.id);
  const pointer = args.pointerCoordinates;
  if (data?.kind !== "card" || data.index === null || !rect || !pointer) {
    return hit;
  }
  if (pointer.y <= rect.top + rect.height / 2) return hit;
  const place = { ...data, index: data.index + 1 };
  const nextIds = [
    boardDropId({ ...place, kind: "gap" }),
    boardDropId({ ...place, kind: "fill" }),
  ];
  const next = args.droppableContainers.find((container) =>
    nextIds.includes(String(container.id)),
  );
  return next ? { id: next.id } : hit;
}

function dropData(
  args: Parameters<CollisionDetection>[0],
  id: Collision["id"],
): BoardDropData | undefined {
  const data = args.droppableContainers.find((container) => container.id === id)
    ?.data.current as BoardDropData | undefined;
  return data?.type === "reorder" ? data : undefined;
}

/** Covers a column's header and the gap between columns, not the sidebar. */
const NEAREST_ZONE_REACH = 120;

const COMBINED_STATUSES: Record<CombinedSection, Task["status"][]> = {
  open: [TaskStatus.TODO, TaskStatus.IN_PROGRESS],
  closed: [TaskStatus.DONE, TaskStatus.CANCELLED],
};

/** A list section that shows two statuses together. */
export type CombinedSection = "open" | "closed";

export interface BoardDropData {
  type: "reorder";
  status: Task["status"];
  index: number | null;
  spaceId?: string;
  combined?: CombinedSection;
  epicId?: string;
  kind: "gap" | "fill" | "empty" | "column" | "row" | "card" | "epic";
}

export interface TaskDropMove {
  taskId: string;
  status: Task["status"];
  index?: number;
}
