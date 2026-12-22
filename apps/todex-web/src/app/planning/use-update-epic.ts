"use client";

import {
  useMutation,
  useQueryClient,
  type QueryKey,
} from "@tanstack/react-query";
import type { UpdateEpicBody } from "@repo/api/todex";

import { toast } from "@lib/toast";
import { todexClient } from "@lib/todex-client";
import { applyEpicQueryData } from "@lib/optimistic-cache";

export function useUpdateEpic() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { epicId: string; body: UpdateEpicBody }) =>
      todexClient.epics.update(input.epicId, input.body),
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey: ["epics"] });
      await queryClient.cancelQueries({ queryKey: ["epic", input.epicId] });
      const previous = [
        ...queryClient.getQueriesData({ queryKey: ["epics"] }),
        ...queryClient.getQueriesData({ queryKey: ["epic", input.epicId] }),
      ];
      const write = (current: unknown) =>
        applyEpicQueryData(current, input.epicId, input.body);
      queryClient.setQueriesData({ queryKey: ["epics"] }, write);
      queryClient.setQueriesData({ queryKey: ["epic", input.epicId] }, write);
      return { previous };
    },
    onError: (_error, _input, context) => {
      restoreQueries(queryClient, context?.previous);
      toast.error("Could not save the epic");
    },
    onSettled: (_epic, _error, input) => {
      void queryClient.invalidateQueries({ queryKey: ["epics"] });
      void queryClient.invalidateQueries({ queryKey: ["epic", input.epicId] });
    },
  });
}

function restoreQueries(
  queryClient: ReturnType<typeof useQueryClient>,
  previous: Array<[QueryKey, unknown]> | undefined,
) {
  previous?.forEach(([queryKey, data]) => {
    queryClient.setQueryData(queryKey, data);
  });
}
