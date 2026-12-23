"use client";

import { useState } from "react";
import type { Space } from "@repo/api/todex";
import { Spinner } from "@repo/ui";

import { NewButton } from "@components/new-button";

import { docsSectionClassName } from "../knowledge/doc-collection";
import {
  CounterSections,
  CURRENT_WEEK_LABEL,
} from "./counters/counter-sections";
import { CountersLayout } from "./counters/counters-layout";
import { CreateCounterDialog } from "./counters/create-counter-dialog";
import { useCounterSections } from "./counters/use-counters";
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
        <SpaceCounterList spaceId={space.id} />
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

function SpaceCounterList({ spaceId }: { spaceId: string }) {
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
      <p className="px-2 py-2 text-sm text-muted-foreground">
        No counters yet.
      </p>
    );
  }
  if (isError || sectionsQuery.isError) {
    return (
      <p className="text-sm text-muted-foreground">Could not load counters.</p>
    );
  }
  return <Spinner delay={150} className="flex-1" />;
}
