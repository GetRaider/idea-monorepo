"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { DocType, emptyGoalDocBody } from "@repo/api/todex";
import type { GoalStatus, Space } from "@repo/api/todex";
import { Spinner } from "@repo/ui";

import { EmptyCard } from "@components/empty-state";
import { GoalIcon } from "@components/icons";
import { Button } from "@components/ui";
import { usePageCrumbs } from "@/components/shell";
import { toast } from "@lib/toast";
import { todexClient } from "@lib/todex-client";

import { docsSectionClassName } from "../../knowledge/doc-collection";
import { useSpaceDialogs } from "../space-dialogs";
import { useTasks } from "../tasks-provider";
import { GoalContent } from "./goal-editor";
import { docFromDraft, type GoalDraft } from "./use-goal-draft";

/** A goal being written; nothing is saved before Create goal. */
export function NewGoal({ spaceId, year, status }: NewGoalProps) {
  const {
    state: { boards },
    meta: { isLoading },
  } = useTasks();
  const { openCreateSpace } = useSpaceDialogs();
  usePageCrumbs([
    { label: "Goals", href: "/planning/goals" },
    { label: "New goal" },
  ]);
  const spaces = boards.filter((board) => !board.isInbox);
  const space = spaces.find((item) => item.id === spaceId) ?? spaces[0];

  return (
    <section className={docsSectionClassName()}>
      {space ? (
        <NewGoalForm space={space} year={year} status={status} />
      ) : isLoading ? (
        <Spinner delay={150} className="flex-1" />
      ) : (
        <EmptyCard
          icon={GoalIcon}
          title="Goals live in Spaces"
          text="Create the first Space, then set a goal for it."
        >
          <Button onClick={() => openCreateSpace()}>New Space</Button>
        </EmptyCard>
      )}
    </section>
  );
}

function NewGoalForm({ space, year, status }: NewGoalFormProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<GoalDraft>(() => ({
    title: "",
    spaceId: space.id,
    ...emptyGoalDocBody(),
    year,
    status,
    linkedTaskIds: [],
  }));
  const createGoal = useMutation({
    mutationFn: () =>
      todexClient.docs.create({ type: DocType.GOAL, ...docFromDraft(draft) }),
    onSuccess: (goal) => {
      queryClient.setQueryData(["docs", goal.id], goal);
      void queryClient.invalidateQueries({ queryKey: ["docs"] });
      router.replace(`/planning/goals/${goal.id}`);
    },
    onError: () => toast.error("Could not create the goal"),
  });

  return (
    <GoalContent
      goalId={null}
      draft={draft}
      onChange={(patch) => setDraft((current) => ({ ...current, ...patch }))}
      actions={
        <>
          <Button variant="secondary" onClick={() => router.back()}>
            Cancel
          </Button>
          <Button
            loading={createGoal.isPending}
            disabled={!draft.title.trim()}
            onClick={() => createGoal.mutate()}
          >
            Create goal
          </Button>
        </>
      }
    />
  );
}

interface NewGoalProps {
  /** Where the goal starts; the first Space when it is null. */
  spaceId: string | null;
  year: number | null;
  status: GoalStatus;
}

interface NewGoalFormProps {
  space: Space;
  year: number | null;
  status: GoalStatus;
}
