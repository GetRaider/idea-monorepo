"use client";

import { useState } from "react";
import type { Space } from "@repo/api/todex";
import { Spinner } from "@repo/ui";

import { Button } from "@components/ui";
import { CounterIcon } from "@components/icons";
import { EmptyCard } from "@components/empty-state";
import { NewButton } from "@components/new-button";

import { docsSectionClassName } from "../knowledge/doc-collection";
import {
  CounterSections,
  CURRENT_WEEK_LABEL,
} from "../counters/counter-sections";
import { CountersLayout } from "../counters/counters-layout";
import { CreateCounterDialog } from "../counters/create-counter-dialog";
import { useCounterSections } from "../counters/use-counters";
import { SpaceHeader } from "./space-header";
import { useSpaceCounters } from "./use-space-counters";

export function SpaceCounters({ space }: { space: Space }) {
  const [isCreating, setIsCreating] = useState(false);

  return (
    <CountersLayout>
      <section className={docsSectionClassName()}>
        <SpaceHeader
          space={space}
          actions={
            <NewButton onClick={() => setIsCreating(true)}>
              New counter
            </NewButton>
          }
        />
        <SpaceCounterList
          spaceId={space.id}
          onCreate={() => setIsCreating(true)}
        />
        {isCreating ? (
          <CreateCounterDialog
            spaceId={space.id}
            onClose={() => setIsCreating(false)}
          />
        ) : null}
      </section>
    </CountersLayout>
  );
}

function SpaceCounterList({
  spaceId,
  onCreate,
}: {
  spaceId: string;
  onCreate: () => void;
}) {
  const { counters, isError } = useSpaceCounters(spaceId);
  const sectionsQuery = useCounterSections();

  if (counters && sectionsQuery.data) {
    return counters.length > 0 ? (
      <CounterSections
        counters={counters}
        sections={sectionsQuery.data}
        progressLabel={CURRENT_WEEK_LABEL}
        arrangeable={false}
      />
    ) : (
      <EmptyCard
        icon={CounterIcon}
        title="No counters yet"
        text="Track how regularly you do something in this Space, or link a counter to its tasks."
      >
        <Button onClick={onCreate}>New counter</Button>
      </EmptyCard>
    );
  }
  if (isError || sectionsQuery.isError) {
    return (
      <p className="text-sm text-muted-foreground">Could not load counters.</p>
    );
  }
  return <Spinner delay={150} className="flex-1" />;
}
