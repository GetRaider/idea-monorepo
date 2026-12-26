"use client";

import type { BoardDropData } from "./task-board-dnd";
import { SubtaskDraftInput, useSubtasksOf } from "./subtask-draft";
import type { NestedTask } from "./task-helpers";
import { TaskRow } from "./task-row";

/** Task rows whose subtasks unfold under them. */
export function TaskTree({ nodes, depth = 0, ...shared }: TaskTreeProps) {
  return (
    <ul>
      {nodes.map((node) => (
        <TaskTreeItem key={node.id} node={node} depth={depth} {...shared} />
      ))}
    </ul>
  );
}

function TaskTreeItem({ node, depth, drop, ...shared }: TaskTreeItemProps) {
  const { expanded } = useSubtasksOf(node.id);
  const { spaceNameById, spaceId, showStatus } = shared;
  return (
    <li>
      <TaskRow
        node={node}
        spaceName={spaceNameById?.get(node.spaceId)}
        spaceId={spaceId}
        depth={depth}
        drop={drop}
        showStatus={showStatus}
      />
      {expanded ? (
        <div className="animate-in fade-in slide-in-from-top-1 duration-base ease-out-soft">
          {node.children.length > 0 ? (
            <TaskTree nodes={node.children} depth={depth + 1} {...shared} />
          ) : null}
          <SubtaskDraftInput
            parentTaskId={node.id}
            className="min-h-11 border-b border-[#222226] pl-[36px] pr-4"
          />
        </div>
      ) : null}
    </li>
  );
}

interface TaskTreeSharedProps {
  /** Left out where every row is of the Space on screen. */
  spaceNameById?: Map<string, string>;
  spaceId?: string;
  drop?: Pick<BoardDropData, "status" | "combined">;
  /** For rows outside a status section, such as tasks inside an epic. */
  showStatus?: boolean;
}

interface TaskTreeProps extends TaskTreeSharedProps {
  nodes: NestedTask[];
  depth?: number;
}

interface TaskTreeItemProps extends TaskTreeSharedProps {
  node: NestedTask;
  depth: number;
}
