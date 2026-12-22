"use client";

import type { Space } from "@repo/api/todex";
import { Spinner } from "@repo/ui";

import { NewButton } from "@components/new-button";

import { docsSectionClassName } from "../knowledge/doc-collection";
import { GoalRows } from "./goals/goal-rows";
import { useCreateGoal } from "./goals/use-create-goal";
import { SpaceHeader } from "./space-header";
import { useSpaceDocs } from "./use-space-docs";

export function SpaceGoals({ space }: { space: Space }) {
  const { goals, isError } = useSpaceDocs(space.id);
  const createGoal = useCreateGoal();

  return (
    <section className={docsSectionClassName()}>
      <SpaceHeader
        space={space}
        actions={
          <NewButton
            onClick={() => createGoal.mutate(space.id)}
            loading={createGoal.isPending}
          >
            New goal
          </NewButton>
        }
      />
      {goals ? (
        <GoalRows goals={goals} emptyLabel="No goals yet." />
      ) : isError ? (
        <p className="text-sm text-muted-foreground">Goals are unavailable.</p>
      ) : (
        <Spinner delay={150} className="flex-1" />
      )}
    </section>
  );
}
