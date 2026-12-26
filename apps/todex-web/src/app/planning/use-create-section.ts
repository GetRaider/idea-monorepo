"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { toast } from "@lib/toast";
import { todexClient } from "@lib/todex-client";

/** Adds a planning section to a Space. */
export function useCreateSection(
  spaceId: string,
  onCreated: (sectionId: string) => void,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (name: string) =>
      todexClient.spaces.createSection(spaceId, { name }),
    onSuccess: (section) => {
      void queryClient.invalidateQueries({ queryKey: ["board", spaceId] });
      onCreated(section.id);
    },
    onError: () => toast.error("Could not add section"),
  });
}
