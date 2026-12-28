"use client";

import type { Space } from "@repo/api/todex";
import { Spinner } from "@repo/ui";

import { docsSectionClassName } from "../knowledge/doc-collection";
import { GoalPageActions } from "../goals/goal-page-actions";
import { GoalRows } from "../goals/goal-rows";
import { SpaceHeader } from "./space-header";
import { useSpaceDocs } from "./use-space-docs";

export function SpaceGoals({ space }: { space: Space }) {
  const { goals, isError } = useSpaceDocs(space.id);

  return (
    <section className={docsSectionClassName()}>
      <SpaceHeader
        space={space}
        actions={
          <GoalPageActions
            goals={goals ?? []}
            spaceId={space.id}
            canCreate={!space.isInbox}
          />
        }
      />
      {goals ? (
        <GoalRows
          goals={goals}
          newGoalSpaceId={space.id}
          canCreate={!space.isInbox}
        />
      ) : isError ? (
        <p className="text-sm text-muted-foreground">Goals are unavailable.</p>
      ) : (
        <Spinner delay={150} className="flex-1" />
      )}
    </section>
  );
}
