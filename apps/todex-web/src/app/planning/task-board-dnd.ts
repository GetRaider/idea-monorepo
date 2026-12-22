import {
  pointerWithin,
  rectIntersection,
  type Collision,
  type CollisionDetection,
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

export const boardCollisionDetection: CollisionDetection = (args) => {
  const pointerHits = pointerWithin(args);
  const hits = pointerHits.length > 0 ? pointerHits : rectIntersection(args);
  const epicHits = hits.filter((hit) => dropKind(args, hit.id) === "epic");
  if (epicHits.length > 0) return [closestToPointer(args, epicHits)];
  if (hits.length <= 1) return hits;
  const gaps = hits.filter((hit) => dropKind(args, hit.id) === "gap");
  const pool = gaps.length > 0 ? gaps : hits;
  return [closestToPointer(args, pool)];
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

function dropKind(
  args: Parameters<CollisionDetection>[0],
  id: Collision["id"],
): BoardDropData["kind"] | undefined {
  const data = args.droppableContainers.find((droppable) => droppable.id === id)
    ?.data.current as BoardDropData | undefined;
  return data?.type === "reorder" ? data.kind : undefined;
}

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
