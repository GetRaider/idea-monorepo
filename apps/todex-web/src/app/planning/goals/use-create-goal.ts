"use client";

import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { DocType } from "@repo/api/todex";

import { toast } from "@lib/toast";
import { todexClient } from "@lib/todex-client";

/** Creates an untitled goal in the given Space and opens it. */
export function useCreateGoal() {
  const router = useRouter();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (spaceId: string | undefined) => {
      if (!spaceId) throw new Error("Choose a space");
      return todexClient.docs.create({
        type: DocType.GOAL,
        title: "Untitled",
        spaceId,
      });
    },
    onSuccess: async (goal) => {
      await queryClient.invalidateQueries({ queryKey: ["docs"] });
      router.push(`/planning/goals/${goal.id}`);
    },
    onError: () => toast.error("Could not create the goal"),
  });
}
