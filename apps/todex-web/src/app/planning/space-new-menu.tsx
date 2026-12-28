"use client";

import { useState } from "react";
import Link from "next/link";
import type { Space } from "@repo/api/todex";
import { DropdownMenu, DropdownMenuTrigger } from "@repo/ui";

import { useOpenCreateMenu } from "@components/create-menu";
import {
  CounterIcon,
  GoalIcon,
  KnowledgeIcon,
  LayersIcon,
  RowsIcon,
  TasksIcon,
} from "@components/icons";
import { NewButton } from "@components/new-button";
import {
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@components/ui";

import { useCountersEnabled } from "../settings/use-counters-enabled";
import { CreateCounterDialog } from "../counters/create-counter-dialog";
import { newGoalUrl } from "../goals/new-goal-url";
import { SectionNameDialog } from "../counters/section-name-dialog";
import { useCreateSection } from "./use-create-section";

/** Everything that can be made in a Space. */
export function SpaceNewMenu({
  space,
  sectionId,
  onSectionCreated,
}: SpaceNewMenuProps) {
  const openCreateMenu = useOpenCreateMenu();
  const [dialog, setDialog] = useState<"section" | "counter" | null>(null);
  const createSection = useCreateSection(space.id, onSectionCreated);
  const { enabled: areCountersEnabled } = useCountersEnabled();
  const close = () => setDialog(null);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <NewButton />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" title="New" className="w-48">
          {space.isInbox ? null : (
            <DropdownMenuItem asChild>
              <Link href={newGoalUrl({ spaceId: space.id })}>
                <GoalIcon size={15} />
                Goal
              </Link>
            </DropdownMenuItem>
          )}
          {ITEMS.map(({ kind, label, icon: Icon }) => (
            <DropdownMenuItem
              key={kind}
              onSelect={() =>
                openCreateMenu({
                  kind,
                  spaceId: space.id,
                  sectionId: sectionId ?? undefined,
                })
              }
            >
              <Icon size={15} />
              {label}
            </DropdownMenuItem>
          ))}
          {areCountersEnabled ? (
            <DropdownMenuItem onSelect={() => setDialog("counter")}>
              <CounterIcon size={15} />
              Counter
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => setDialog("section")}>
            <RowsIcon size={15} />
            Section
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {dialog === "section" ? (
        <SectionNameDialog
          placeholder="Marketing"
          isPending={createSection.isPending}
          onClose={close}
          onSubmit={(name) => createSection.mutate(name, { onSuccess: close })}
        />
      ) : null}
      {dialog === "counter" ? (
        <CreateCounterDialog spaceId={space.id} onClose={close} />
      ) : null}
    </>
  );
}

const ITEMS = [
  { kind: "task", label: "Task", icon: TasksIcon },
  { kind: "epic", label: "Epic", icon: LayersIcon },
  { kind: "doc", label: "Doc", icon: KnowledgeIcon },
] as const;

interface SpaceNewMenuProps {
  space: Space;
  /** The section new tasks and epics start in. */
  sectionId: string | null;
  onSectionCreated: (sectionId: string) => void;
}
