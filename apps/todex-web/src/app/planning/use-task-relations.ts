import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { RelationEntityType, RelationKind } from "@repo/api/todex";
import type { RelationNeighbor } from "@repo/api/todex";

import { toast } from "@lib/toast";
import { todexClient } from "@lib/todex-client";

import { relationLabel, type DependencyLabel } from "./task-helpers";
import { BLOCKED_TASKS_QUERY_KEY } from "./use-task-blockers";

export function useTaskRelations(taskId: string) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ["relations", taskId],
    queryFn: () => todexClient.relations.list(RelationEntityType.TASK, taskId),
  });
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: BLOCKED_TASKS_QUERY_KEY });
    return queryClient.invalidateQueries({ queryKey: ["relations"] });
  };
  const addDependency = useMutation({
    mutationFn: ({ label, otherTaskId }: AddDependencyInput) => {
      const current = { type: RelationEntityType.TASK, id: taskId };
      const other = { type: RelationEntityType.TASK, id: otherTaskId };
      return todexClient.relations.create({
        kind:
          label === "Relates to"
            ? RelationKind.RELATED_TO
            : RelationKind.DEPENDS_ON,
        source: label === "Blocks" ? other : current,
        target: label === "Blocks" ? current : other,
      });
    },
    onError: (error) => toast.error(error.message),
    onSettled: refresh,
  });
  const removeDependency = useMutation({
    mutationFn: (relationId: string) =>
      todexClient.relations.remove(relationId),
    onError: () => toast.error("Could not remove the dependency"),
    onSettled: refresh,
  });

  return {
    dependencies: query.data ? taskDependencies(query.data) : undefined,
    mentions: query.data?.filter(
      (relation) => relation.kind === RelationKind.REFERENCES,
    ),
    isError: query.isError,
    addDependency,
    removeDependency,
  };
}

function taskDependencies(relations: RelationNeighbor[]): TaskDependency[] {
  return DEPENDENCY_LABELS.flatMap((label) =>
    relations.flatMap(({ task, ...relation }) =>
      task && relationLabel(relation) === label
        ? [{ ...relation, ...task, label }]
        : [],
    ),
  );
}

export const DEPENDENCY_LABELS: readonly DependencyLabel[] = [
  "Is blocked by",
  "Blocks",
  "Relates to",
];

interface AddDependencyInput {
  label: DependencyLabel;
  otherTaskId: string;
}

export type TaskDependency = Omit<RelationNeighbor, "task"> &
  NonNullable<RelationNeighbor["task"]> & { label: DependencyLabel };
