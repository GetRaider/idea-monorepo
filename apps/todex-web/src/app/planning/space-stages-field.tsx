"use client";

import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { PROGRESS_STAGE_TEMPLATES } from "@repo/api/todex";
import type { ProgressStageInput, Space } from "@repo/api/todex";

import { CloseIcon, PlusIcon } from "@components/icons";
import { SegmentedControl } from "@components/segmented-control";
import { Button, Field, TextField } from "@components/ui";
import { todexClient } from "@lib/todex-client";

import { useBoardAxes } from "./board-axes";

/** Steps a task goes through while it is In Progress. */
export function SpaceStagesField({ stages, onChange }: SpaceStagesFieldProps) {
  const [custom, setCustom] = useState(false);
  const mode = stagesMode(stages, custom);

  function selectMode(next: StagesMode) {
    setCustom(next === "custom");
    if (next === "none") onChange([]);
    if (next === "founder") onChange(founderStages(stages));
    if (next === "custom" && stages.length === 0) onChange([{ name: "" }]);
  }

  function rename(index: number, name: string) {
    setCustom(true);
    onChange(
      stages.map((stage, position) =>
        position === index ? { ...stage, name } : stage,
      ),
    );
  }

  return (
    <Field
      label="Progress stage"
      note={
        mode === "none"
          ? "Off. Turn it on to track where a task in progress is."
          : "Shown on tasks in progress. Removing a stage clears it from its tasks."
      }
    >
      <SegmentedControl
        label="Progress stage"
        className="flex"
        options={STAGE_MODES}
        value={mode}
        onChange={selectMode}
      />
      {mode === "none" ? null : (
        <div className="flex animate-in flex-col gap-1.5 fade-in slide-in-from-top-1 duration-base ease-out-soft">
          {stages.map((stage, index) => (
            <div key={stage.id ?? index} className="flex items-center gap-1.5">
              <TextField
                aria-label={`Stage ${index + 1}`}
                placeholder="Stage name"
                maxLength={200}
                value={stage.name}
                className="flex-1"
                onChange={(event) => rename(index, event.target.value)}
                onKeyDown={(event) => {
                  if (event.key !== "Enter") return;
                  // Enter would save the whole Space.
                  event.preventDefault();
                }}
              />
              <button
                type="button"
                aria-label={`Remove stage ${stage.name || index + 1}`}
                className="grid size-7 shrink-0 place-items-center rounded-md text-[#6f6f76] outline-none transition-colors hover:bg-[#1f1f23] hover:text-foreground focus-visible:ring-2 focus-visible:ring-white/30"
                onClick={() => {
                  setCustom(true);
                  onChange(stages.filter((_, position) => position !== index));
                }}
              >
                <CloseIcon size={12} />
              </button>
            </div>
          ))}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="self-start"
            disabled={stages.length >= MAX_STAGES}
            onClick={() => {
              setCustom(true);
              onChange([...stages, { name: "" }]);
            }}
          >
            <PlusIcon size={13} />
            Add stage
          </Button>
        </div>
      )}
    </Field>
  );
}

/** The stages of an existing Space as an editable copy, saved with the Space. */
export function useSpaceStages(space: Space | undefined) {
  const queryClient = useQueryClient();
  const saved = useBoardAxes(space?.id ?? null).data?.progressStages;
  const [draft, setDraft] = useState<ProgressStageInput[] | null>(null);

  useEffect(() => {
    if (!saved) return;
    setDraft(
      (current) => current ?? saved.map(({ id, name }) => ({ id, name })),
    );
  }, [saved]);

  async function save() {
    if (!space || !saved || !draft) return;
    const stages = draft
      .map((stage) => ({ ...stage, name: stage.name.trim() }))
      .filter((stage) => stage.name !== "");
    const unchanged =
      stages.length === saved.length &&
      stages.every(
        (stage, index) =>
          stage.id === saved[index]?.id && stage.name === saved[index]?.name,
      );
    if (unchanged) return;
    await todexClient.spaces.replaceProgressStages(space.id, { stages });
    void queryClient.invalidateQueries({ queryKey: ["board", space.id] });
    void queryClient.invalidateQueries({ queryKey: ["tasks"] });
  }

  return { stages: draft, setStages: setDraft, save };
}

function stagesMode(stages: ProgressStageInput[], custom: boolean): StagesMode {
  if (custom) return "custom";
  if (stages.length === 0) return "none";
  const isFounder =
    stages.length === FOUNDER.length &&
    stages.every((stage, index) => stage.name === FOUNDER[index]);
  return isFounder ? "founder" : "custom";
}

/** Stages that already have a template name keep their tasks. */
function founderStages(current: ProgressStageInput[]): ProgressStageInput[] {
  return FOUNDER.map(
    (name) => current.find((stage) => stage.name === name) ?? { name },
  );
}

const FOUNDER: readonly string[] = PROGRESS_STAGE_TEMPLATES.founder;
const MAX_STAGES = 30;

const STAGE_MODES: { value: StagesMode; label: string }[] = [
  { value: "none", label: "None" },
  { value: "founder", label: "Founder" },
  { value: "custom", label: "Custom" },
];

type StagesMode = "none" | "founder" | "custom";

interface SpaceStagesFieldProps {
  stages: ProgressStageInput[];
  onChange: (stages: ProgressStageInput[]) => void;
}
