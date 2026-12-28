"use client";

import { useState, type ReactNode } from "react";
import { formatCounterRule, formatCounterSchedule } from "@repo/api/todex";
import type { CounterDetail } from "@repo/api/todex";

import { SpaceTile } from "../planning/space-tile";
import { TaskCard, TaskTextButton } from "../planning/task-section.ui";
import { useTasks } from "../planning/tasks-provider";
import { CounterFormDialog } from "./counter-form-dialog";
import { countsFrom, formatLocalDate } from "./counter-helpers";
import { useCounterActions, useCounterSections } from "./use-counters";

export function CounterSettings({ counter }: { counter: CounterDetail }) {
  const {
    state: { boards },
  } = useTasks();
  const { data: sections = [] } = useCounterSections();
  const { update } = useCounterActions(counter.id);
  const [isEditing, setIsEditing] = useState(false);
  const spaces = boards.filter((board) => counter.spaceIds.includes(board.id));
  const section = sections.find(({ id }) => id === counter.sectionId);
  const { pendingChange } = counter;

  return (
    <TaskCard
      title="Settings"
      header={
        <TaskTextButton className="ml-auto" onClick={() => setIsEditing(true)}>
          Edit
        </TaskTextButton>
      }
    >
      <dl className="grid grid-cols-[100px_minmax(0,1fr)] gap-x-3 gap-y-3.5 p-4 text-[13px]">
        <Setting label={spaces.length > 1 ? "Spaces" : "Space"}>
          {spaces.length === 0
            ? "No Space"
            : spaces.map((space) => (
                <span key={space.id} className="flex items-center gap-1.5">
                  <SpaceTile space={space} size={16} />
                  <span className="truncate">{space.name}</span>
                </span>
              ))}
        </Setting>
        <Setting label="Section">{section?.name ?? "No section"}</Setting>
        <Setting label="Times per day">{counter.target}</Setting>
        <Setting label="Days">
          {formatCounterSchedule(counter.schedule)}
        </Setting>
        <Setting label="Counts from">{countsFrom(counter)}</Setting>
        <Setting label="Time zone">{counter.timeZone}</Setting>
      </dl>
      {pendingChange ? (
        <p className="border-t border-[#222226] px-4 py-3 text-[12.5px] text-amber-400">
          From {formatLocalDate(pendingChange.effectiveDate)}:{" "}
          {formatCounterRule(pendingChange)}
        </p>
      ) : null}
      {isEditing ? (
        <CounterFormDialog
          counter={counter}
          isPending={update.isPending}
          onClose={() => setIsEditing(false)}
          onSubmit={(values) =>
            update.mutate(values, { onSuccess: () => setIsEditing(false) })
          }
        />
      ) : null}
    </TaskCard>
  );
}

function Setting({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="flex min-w-0 flex-col gap-1.5 break-words">{children}</dd>
    </>
  );
}
