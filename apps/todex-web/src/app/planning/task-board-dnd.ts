import {
  pointerWithin,
  type Collision,
  type CollisionDetection,
  type DroppableContainer,
  type Modifier,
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

/** Keeps the dragged chip under the pointer, wherever the card was grabbed. */
export const chipAtPointer: Modifier = ({
  activatorEvent,
  activeNodeRect,
  transform,
}) => {
  if (!(activatorEvent instanceof MouseEvent) || !activeNodeRect) {
    return transform;
  }
  return {
    ...transform,
    x: transform.x + activatorEvent.clientX - activeNodeRect.left - CHIP_GRIP,
    y: transform.y + activatorEvent.clientY - activeNodeRect.top - CHIP_GRIP,
  };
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
 * The move a drop inside one Space asks for, or null when nothing changes.
 * Without reordering the shown order is not the saved one, so only the status
 * is sent.
 */
export function resolveTaskDrop({
  task,
  drop,
  columns,
  reorderEnabled,
}: {
  task: Pick<Task, "id" | "spaceId" | "status">;
  drop: BoardDropData;
  columns: Record<Task["status"], BoardDropNode[]>;
  reorderEnabled: boolean;
}): { status: Task["status"]; index?: number } | null {
  if (!reorderEnabled || drop.index == null) {
    const status = dropStatus(task.status, drop);
    return status === task.status ? null : { status };
  }
  const spaceNodes = (status: Task["status"]) =>
    columns[status].filter((node) => node.spaceId === task.spaceId);
  const move =
    drop.combined === "open"
      ? resolveCombinedOpenDrop(
          spaceNodes(TaskStatus.TODO),
          spaceNodes(TaskStatus.IN_PROGRESS),
          task.id,
          task.spaceId,
          drop.index,
        )
      : {
          status: drop.status,
          index: sameBoardDropIndex(
            spaceNodes(drop.status),
            task.id,
            task.spaceId,
            drop.index,
          ),
        };
  const currentIndex = spaceNodes(task.status).findIndex(
    (node) => node.id === task.id,
  );
  return move.status === task.status && move.index === currentIndex
    ? null
    : move;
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
const CHIP_GRIP = 14;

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
