import { useMutation, useQueryClient } from "@tanstack/react-query";

import { toast } from "@lib/toast";
import { todexClient } from "@lib/todex-client";

/** Adds a task to the end of the queue. */
export function useEnqueueTask() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (taskId: string) => todexClient.execution.enqueue({ taskId }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["execution"] }),
    onError: (error) =>
      toast.error(error.message || "Could not add the task to the queue"),
  });
}
