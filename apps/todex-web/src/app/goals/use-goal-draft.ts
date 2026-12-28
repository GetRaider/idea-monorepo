import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { DocType } from "@repo/api/todex";
import type { GoalDoc } from "@repo/api/todex";

import { applyDocsQueryData } from "@lib/optimistic-cache";
import { toast } from "@lib/toast";
import { todexClient } from "@lib/todex-client";

/** The open goal as it is being edited; changes are saved shortly after. */
export function useGoalDraft(goalId: string) {
  const queryClient = useQueryClient();
  const goalQuery = useQuery({
    queryKey: ["docs", goalId],
    queryFn: () => todexClient.docs.get(goalId),
  });
  const [draft, setDraft] = useState<GoalDraft | null>(null);
  const draftRef = useRef<GoalDraft | null>(null);
  const unsavedRef = useRef<GoalDraft | null>(null);
  const loadedGoalIdRef = useRef<string | null>(null);
  const saveRef = useRef<(next: GoalDraft) => void>(() => undefined);
  const goal = goalQuery.data?.type === DocType.GOAL ? goalQuery.data : null;

  useEffect(() => {
    if (!goal || loadedGoalIdRef.current === goal.id) return;
    loadedGoalIdRef.current = goal.id;
    show(draftFromGoal(goal));
  }, [goal]);

  const save = useMutation({
    mutationFn: (next: GoalDraft) =>
      todexClient.docs.update(goalId, docFromDraft(next)),
    onMutate: async (next) => {
      await queryClient.cancelQueries({ queryKey: ["docs"] });
      const previous = queryClient.getQueriesData({ queryKey: ["docs"] });
      queryClient.setQueriesData({ queryKey: ["docs"] }, (current) =>
        applyDocsQueryData(current, goalId, {
          kind: "update",
          patch: docFromDraft(next),
        }),
      );
      return { previous };
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(["docs", goalId], updated);
    },
    onError: (_error, next, context) => {
      context?.previous.forEach(([queryKey, data]) => {
        queryClient.setQueryData(queryKey, data);
      });
      toast.error("Could not save the goal");
      const saved = context?.previous.find(
        ([queryKey]) => queryKey[1] === goalId,
      )?.[1];
      if (!isGoalDoc(saved)) return;
      if (draftRef.current && isSameDraft(draftRef.current, next)) {
        show(draftFromGoal(saved));
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["docs"] });
    },
  });
  saveRef.current = save.mutate;

  function show(next: GoalDraft) {
    draftRef.current = next;
    setDraft(next);
  }

  function change(patch: Partial<GoalDraft>) {
    if (!draftRef.current) return;
    unsavedRef.current = { ...draftRef.current, ...patch };
    show(unsavedRef.current);
  }

  useEffect(() => {
    if (!draft || unsavedRef.current !== draft || !draft.title.trim()) return;
    const handle = setTimeout(() => {
      unsavedRef.current = null;
      saveRef.current(draft);
    }, SAVE_DELAY_MS);
    return () => clearTimeout(handle);
  }, [draft]);

  // Leaving the page within the delay must not lose the last change.
  useEffect(
    () => () => {
      const unsaved = unsavedRef.current;
      if (unsaved?.title.trim()) saveRef.current(unsaved);
    },
    [],
  );

  return {
    goal,
    draft,
    change,
    /** Drops what is not saved yet, for a goal that is being deleted. */
    discard: () => {
      unsavedRef.current = null;
    },
    isSaving: save.isPending,
    isLoading: goalQuery.isLoading,
    isMissing:
      goalQuery.isError ||
      (goalQuery.data != null && goalQuery.data.type !== DocType.GOAL),
  };
}

function draftFromGoal(goal: GoalDoc): GoalDraft {
  return {
    title: goal.title,
    spaceId: goal.spaceId,
    ...goal.body,
    linkedTaskIds: goal.linkedTaskIds,
  };
}

/** What the API saves for a draft. */
export function docFromDraft({
  title,
  spaceId,
  linkedTaskIds,
  ...body
}: GoalDraft) {
  return { title: title.trim(), spaceId, body, linkedTaskIds };
}

function isSameDraft(left: GoalDraft, right: GoalDraft) {
  return JSON.stringify(left) === JSON.stringify(right);
}

function isGoalDoc(value: unknown): value is GoalDoc {
  return (
    typeof value === "object" &&
    value !== null &&
    "type" in value &&
    value.type === DocType.GOAL &&
    "body" in value
  );
}

const SAVE_DELAY_MS = 400;

export type GoalDraft = GoalDoc["body"] &
  Pick<GoalDoc, "title" | "spaceId" | "linkedTaskIds">;
