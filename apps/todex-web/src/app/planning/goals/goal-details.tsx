"use client";

import type { ReactNode } from "react";
import { GoalStatus } from "@repo/api/todex";
import { cn } from "@repo/ui";

import { CheckIcon } from "@components/icons";
import { SegmentedControl } from "@components/segmented-control";

import { TaskCard } from "../task-section.ui";
import { dueDatePeriod, goalPeriodLabel, yearChoices } from "./goal-periods";
import { GoalStatusGlyph } from "./goal.ui";
import { GOAL_STATUS_LABEL } from "./goal-status";
import type { GoalDraft } from "./use-goal-draft";

export function GoalStatusCard({ draft, onChange }: GoalDetailProps) {
  return (
    <TaskCard title="Status">
      <div role="radiogroup" aria-label="Status" className="p-1.5">
        {Object.values(GoalStatus).map((status) => {
          const isCurrent = status === draft.status;
          return (
            <button
              key={status}
              type="button"
              role="radio"
              aria-checked={isCurrent}
              className={cn(
                "flex min-h-[34px] w-full items-center gap-2.5 rounded-[7px] px-2.5 text-left text-[13px] text-[#cfcfd3] hover:bg-[#1c1c20]",
                isCurrent && "bg-[#1f1f23] text-foreground",
              )}
              onClick={() => onChange({ status })}
            >
              <GoalStatusGlyph status={status} />
              {GOAL_STATUS_LABEL[status]}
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

export function GoalWhenCard({ draft, onChange }: GoalDetailProps) {
  const { year, quarter, deadline } = draft;

  return (
    <TaskCard title="When">
      <div className="flex flex-col gap-3.5 p-4">
        <WhenField label="Due date">
          <input
            type="date"
            aria-label="Due date"
            value={deadline ?? ""}
            className="h-[34px] w-full rounded-lg border border-[#26262b] bg-[#0b0b0d] px-2.5 text-[13px] text-foreground outline-none [color-scheme:dark] focus-visible:border-[#45454c]"
            onChange={(event) => onChange(dueDatePeriod(event.target.value))}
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

interface WhenFieldProps {
  label: string;
  children: ReactNode;
}
