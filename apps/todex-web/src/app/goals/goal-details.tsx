"use client";

import type { ReactNode } from "react";
import { GoalStatus } from "@repo/api/todex";
import { cn } from "@repo/ui";

import { CheckIcon } from "@components/icons";
import { SegmentedControl } from "@components/segmented-control";

import { PRIORITY_ORDER } from "../planning/task-helpers";
import { DatePicker } from "../planning/task-pickers";
import { TaskCard } from "../planning/task-section.ui";
import { dueDatePeriod, goalPeriodLabel, yearChoices } from "./goal-periods";
import { GoalPriorityLabel, GoalStatusGlyph } from "./goal.ui";
import { GOAL_STATUS_LABEL } from "./goal-status";
import type { GoalDraft } from "./use-goal-draft";

export function GoalStatusCard({ draft, onChange }: GoalDetailProps) {
  return (
    <ChoiceCard
      title="Status"
      value={draft.status}
      options={Object.values(GoalStatus).map((status) => ({
        value: status,
        label: (
          <>
            <GoalStatusGlyph status={status} />
            {GOAL_STATUS_LABEL[status]}
          </>
        ),
      }))}
      onSelect={(status) => onChange({ status })}
    />
  );
}

export function GoalPriorityCard({ draft, onChange }: GoalDetailProps) {
  return (
    <ChoiceCard
      title="Priority"
      value={draft.priority}
      options={PRIORITY_ORDER.map((priority) => ({
        value: priority,
        label: <GoalPriorityLabel priority={priority} />,
      }))}
      onSelect={(priority) => onChange({ priority })}
    />
  );
}

export function GoalWhenCard({ draft, onChange }: GoalDetailProps) {
  const { year, quarter, deadline } = draft;

  return (
    <TaskCard title="When">
      <div className="flex flex-col gap-3.5 p-4">
        <WhenField label="Due date">
          <DatePicker
            appearance="plain"
            emptyLabel="Empty"
            triggerClassName="h-[34px] w-full rounded-lg border border-[#26262b] bg-[#0b0b0d] px-2.5 text-[13px]"
            value={deadline ?? ""}
            onChange={(date) => onChange(dueDatePeriod(date))}
          />
        </WhenField>
        <WhenField label="Year">
          <SegmentedControl
            label="Year"
            className="flex"
            value={year === null ? BACKLOG : String(year)}
            options={[
              ...yearChoices(new Date().getFullYear(), year).map((choice) => ({
                value: String(choice),
                label: String(choice),
              })),
              { value: BACKLOG, label: "Backlog" },
            ]}
            onChange={(value) =>
              onChange(
                value === BACKLOG
                  ? { year: null, quarter: null }
                  : { year: Number(value) },
              )
            }
          />
        </WhenField>
        <WhenField label="Quarter">
          <SegmentedControl
            label="Quarter"
            className="flex"
            disabled={year === null}
            value={String(quarter)}
            options={["1", "2", "3", "4"].map((value) => ({
              value,
              label: `Q${value}`,
            }))}
            // Clicking the chosen quarter clears it.
            onChange={(value) =>
              onChange({
                quarter: Number(value) === quarter ? null : Number(value),
              })
            }
          />
        </WhenField>
        <p className="text-[12.5px] leading-[19px] text-muted-foreground">
          {year === null
            ? "Pick a year to move it out of Backlog."
            : `Grouped under ${goalPeriodLabel(year, quarter)}.`}{" "}
          Setting a due date fills year and quarter.
        </p>
      </div>
    </TaskCard>
  );
}

function ChoiceCard<Value extends string>({
  title,
  value,
  options,
  onSelect,
}: ChoiceCardProps<Value>) {
  return (
    <TaskCard title={title}>
      <div role="radiogroup" aria-label={title} className="p-1.5">
        {options.map((option) => {
          const isCurrent = option.value === value;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={isCurrent}
              className={cn(
                "flex min-h-[34px] w-full items-center gap-2.5 rounded-[7px] px-2.5 text-left text-[13px] text-[#cfcfd3] hover:bg-[#1c1c20]",
                isCurrent && "bg-[#1f1f23] text-foreground",
              )}
              onClick={() => onSelect(option.value)}
            >
              {option.label}
              {isCurrent ? (
                <CheckIcon size={13} className="ml-auto text-[#8fe0a8]" />
              ) : null}
            </button>
          );
        })}
      </div>
    </TaskCard>
  );
}

function WhenField({ label, children }: WhenFieldProps) {
  return (
    <div className="flex flex-col gap-2">
      <span aria-hidden className="text-xs text-muted-foreground">
        {label}
      </span>
      {children}
    </div>
  );
}

const BACKLOG = "backlog";

interface GoalDetailProps {
  draft: GoalDraft;
  onChange: (patch: Partial<GoalDraft>) => void;
}

interface ChoiceCardProps<Value extends string> {
  title: string;
  value: Value;
  options: { value: Value; label: ReactNode }[];
  onSelect: (value: Value) => void;
}

interface WhenFieldProps {
  label: string;
  children: ReactNode;
}
