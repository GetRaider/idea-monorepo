"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { toast } from "@lib/toast";
import { todexClient } from "@lib/todex-client";
import { workspaceQueryOptions } from "@lib/workspace-query";

/** Years the workspace keeps on Goals, with or without a goal in them. */
export function useGoalYears() {
  const queryClient = useQueryClient();
  const { data } = useQuery(workspaceQueryOptions);
  const goalYears = data?.workspace.goalYears ?? [];
  const save = useMutation({
    mutationFn: (years: number[]) =>
      todexClient.workspaces.update({ goalYears: years }),
    onSuccess: (workspace) => {
      queryClient.setQueryData(
        workspaceQueryOptions.queryKey,
        (current) => current && { ...current, workspace },
      );
    },
    onError: () => toast.error("Could not save the years"),
  });

  return {
    goalYears,
    isLoaded: Boolean(data),
    isSaving: save.isPending,
    addYear: (year: number) =>
      save.mutate([...goalYears, year].sort((left, right) => left - right)),
    removeYear: (year: number) =>
      save.mutate(goalYears.filter((item) => item !== year)),
  };
}
