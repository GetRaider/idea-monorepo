import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { GoalDoc } from "@repo/api/todex";

import { applyDocsQueryData } from "@lib/optimistic-cache";
import { toast } from "@lib/toast";
import { todexClient } from "@lib/todex-client";

/** Changes a goal from a list, before it is opened. */
export function useUpdateGoal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ goalId, ...body }: GoalChange) =>
      todexClient.docs.update(goalId, { body }),
    onMutate: async ({ goalId, ...body }) => {
      await queryClient.cancelQueries({ queryKey: ["docs"] });
      const previous = queryClient.getQueriesData({ queryKey: ["docs"] });
      queryClient.setQueriesData({ queryKey: ["docs"] }, (current) =>
        applyDocsQueryData(current, goalId, {
          kind: "update",
          patch: { body },
        }),
      );
      return { previous };
    },
    onError: (_error, _change, context) => {
      context?.previous.forEach(([queryKey, data]) =>
        queryClient.setQueryData(queryKey, data),
      );
      toast.error("Could not update the goal");
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["docs"] }),
  });
}

export type GoalChange = { goalId: string } & Partial<
  Pick<GoalDoc["body"], "status" | "priority">
>;
