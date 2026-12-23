"use client";

import { useQuery } from "@tanstack/react-query";
import { DocType } from "@repo/api/todex";
import { Spinner } from "@repo/ui";

import { PageHeader } from "@/components/shell";
import { NewButton } from "@components/new-button";
import { todexClient } from "@lib/todex-client";
import { docsSectionClassName } from "../../knowledge/doc-collection";
import { GoalRows } from "./goal-rows";
import { useCreateGoal } from "./use-create-goal";

export default function GoalsPage() {
  const goalsQuery = useQuery({
    queryKey: ["docs", { type: DocType.GOAL }],
    queryFn: () => todexClient.docs.list({ type: DocType.GOAL }),
  });
  const spacesQuery = useQuery({
    queryKey: ["boards"],
    queryFn: () => todexClient.spaces.list(),
  });
  const inboxSpaceId = spacesQuery.data?.find((space) => space.isInbox)?.id;
  const createGoal = useCreateGoal();

  return (
    <section className={docsSectionClassName()}>
      <PageHeader
        title="Goals"
        actions={
          <NewButton
            onClick={() => createGoal.mutate(inboxSpaceId)}
            loading={createGoal.isPending}
          >
            New goal
          </NewButton>
        }
      />
      {goalsQuery.isPending ? (
        <Spinner delay={150} className="flex-1" />
      ) : goalsQuery.isError ? (
        <p className="text-sm text-muted-foreground">Goals are unavailable.</p>
      ) : (
        <GoalRows goals={goalsQuery.data} showSpace />
      )}
    </section>
  );
}
