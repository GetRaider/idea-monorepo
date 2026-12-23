"use client";

import {
  createContext,
  use,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  keepPreviousData,
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { ContextMenu, ContextMenuTrigger, cn } from "@repo/ui";
import {
  PROGRESS_STAGE_TEMPLATES,
  ProgressStageTemplate,
} from "@repo/api/todex";
import type { SpaceProgressStage } from "@repo/api/todex";

import { ContextMenuContent, ContextMenuItem } from "@components/ui";
import { toast } from "@lib/toast";
import { PlusIcon } from "@components/icons";
import { staleContentClassName } from "@lib/stale-content";
import { todexClient } from "@lib/todex-client";

import { MenuOption, MenuTitle } from "./menu-option";
import { useCreateSection } from "./use-create-section";

const EMPTY_STAGE_NAMES = new Map<string, string>();
const StageNameContext = createContext(EMPTY_STAGE_NAMES);

export function BoardAxes({
  spaceId,
  sectionId,
  openTaskCounts,
  onAreaId,
}: {
  spaceId: string;
  sectionId: string | null;
  openTaskCounts: ReadonlyMap<string, number>;
  onAreaId: (sectionId: string | null) => void;
}) {
  const queryClient = useQueryClient();
  const boardQuery = useQuery({
    queryKey: ["board", spaceId],
    queryFn: () => todexClient.spaces.get(spaceId),
    placeholderData: keepPreviousData,
  });
  const areas = boardQuery.data?.sections ?? [];
  const defaultSectionId = areas.find((area) => area.isDefault)?.id ?? null;
  const [renamingAreaId, setRenamingAreaId] = useState<string | null>(null);
  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["board", spaceId] });
  };

  const createSection = useCreateSection(spaceId, onAreaId);
  const renameArea = useMutation({
    mutationFn: (input: { sectionId: string; name: string }) =>
      todexClient.spaces.updateSection(spaceId, input.sectionId, {
        name: input.name,
      }),
    onSuccess: () => {
      invalidate();
      setRenamingAreaId(null);
    },
    onError: () => toast.error("Could not rename section"),
  });
  const removeSection = useMutation({
    mutationFn: (nextAreaId: string) =>
      todexClient.spaces.removeSection(spaceId, nextAreaId),
    onSuccess: (_result, nextAreaId) => {
      invalidate();
      void queryClient.invalidateQueries({ queryKey: ["tasks"] });
      if (sectionId === nextAreaId) onAreaId(defaultSectionId);
    },
    onError: () => toast.error("Could not delete section"),
  });

  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-1.5",
        boardQuery.isPlaceholderData && staleContentClassName,
      )}
    >
      {areas.map((area) =>
        renamingAreaId === area.id ? (
          <NameForm
            key={area.id}
            label={`Rename ${area.name}`}
            placeholder="Section name"
            initialValue={area.name}
            pending={renameArea.isPending}
            startOpen
            onSubmit={(name) => renameArea.mutate({ sectionId: area.id, name })}
            onClose={() => setRenamingAreaId(null)}
          />
        ) : (
          <SectionChip
            key={area.id}
            name={area.name}
            openTaskCount={openTaskCounts.get(area.id) ?? 0}
            active={sectionId === area.id}
            canDelete={!area.isDefault}
            onSelect={() => onAreaId(area.id)}
            onRename={() => setRenamingAreaId(area.id)}
            onDelete={() => removeSection.mutate(area.id)}
          />
        ),
      )}
      <NameForm
        label="Add section"
        buttonText="+ Section"
        placeholder="Section name"
        pending={createSection.isPending}
        onSubmit={(name) => createSection.mutate(name)}
      />
    </div>
  );
}

export function ProgressStageSettings({ spaceId }: { spaceId: string }) {
  const queryClient = useQueryClient();
  const boardQuery = useQuery({
    queryKey: ["board", spaceId],
    queryFn: () => todexClient.spaces.get(spaceId),
    placeholderData: keepPreviousData,
  });
  const stages = boardQuery.data?.progressStages ?? [];
  const [creating, setCreating] = useState(false);
  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["board", spaceId] });
    void queryClient.invalidateQueries({ queryKey: ["tasks"] });
  };
  const replaceStages = useMutation({
    mutationFn: (next: Array<{ id?: string; name: string }>) =>
      todexClient.spaces.replaceProgressStages(spaceId, { stages: next }),
    onSuccess: () => {
      invalidate();
      setCreating(false);
    },
    onError: () => toast.error("Could not update stages"),
  });
  const applyFounder = useMutation({
    mutationFn: () =>
      todexClient.spaces.applyProgressStageTemplate(spaceId, {
        template: ProgressStageTemplate.FOUNDER,
      }),
    onSuccess: () => {
      invalidate();
      setCreating(false);
    },
    onError: () => toast.error("Could not apply stages"),
  });
  const mode = stageMode(stages, creating);

  function selectMode(next: StageMode) {
    if (next === "none") {
      setCreating(false);
      if (stages.length > 0) replaceStages.mutate([]);
      return;
    }
    if (next === "founder") {
      setCreating(false);
      if (!isFounderTemplate(stages)) applyFounder.mutate();
      return;
    }
    setCreating(true);
  }

  return (
    <div className={cn(boardQuery.isPlaceholderData && staleContentClassName)}>
      <MenuTitle>Progress stage</MenuTitle>
      {STAGE_MODES.map((option) => (
        <MenuOption
          key={option.value}
          label={option.label}
          selected={mode === option.value}
          onSelect={() => selectMode(option.value)}
        />
      ))}
      {mode === "none" ? null : (
        <div className="flex flex-col gap-1 px-[9px] pb-2 pt-1">
          {stages.map((stage) => (
            <StageRow
              key={`${stage.id}:${stage.name}`}
              stage={stage}
              onRename={(name) =>
                replaceStages.mutate(
                  stages.map((item) =>
                    item.id === stage.id
                      ? { id: item.id, name }
                      : { id: item.id, name: item.name },
                  ),
                )
              }
              onDelete={() =>
                replaceStages.mutate(
                  stages
                    .filter((item) => item.id !== stage.id)
                    .map((item) => ({ id: item.id, name: item.name })),
                )
              }
            />
          ))}
          {creating || stages.length > 0 ? (
            <NameForm
              label="Add stage"
              placeholder="Stage name"
              pending={replaceStages.isPending}
              startOpen={creating && stages.length === 0}
              onSubmit={(name) =>
                replaceStages.mutate([
                  ...stages.map((stage) => ({
                    id: stage.id,
                    name: stage.name,
                  })),
                  { name },
                ])
              }
              onClose={() => setCreating(false)}
            />
          ) : null}
        </div>
      )}
    </div>
  );
}

export function StageNameProvider({
  spaceIds,
  children,
}: {
  spaceIds: string[];
  children: ReactNode;
}) {
  const names = useStageNames(spaceIds);
  return (
    <StageNameContext.Provider value={names}>
      {children}
    </StageNameContext.Provider>
  );
}

export function useStageName(progressStageId: string | null): string | null {
  const names = use(StageNameContext);
  if (!progressStageId) return null;
  return names.get(progressStageId) ?? null;
}

export function useBoardAxes(spaceId: string | null) {
  return useQuery({
    queryKey: ["board", spaceId],
    queryFn: () => todexClient.spaces.get(spaceId!),
    enabled: !!spaceId,
    placeholderData: keepPreviousData,
  });
}

function useStageNames(spaceIds: string[]) {
  const uniqueBoardIds = [...new Set(spaceIds)].sort();
  const boards = useQueries({
    queries: uniqueBoardIds.map((spaceId) => ({
      queryKey: ["board", spaceId],
      queryFn: () => todexClient.spaces.get(spaceId),
      placeholderData: keepPreviousData,
    })),
  });
  const names = new Map<string, string>();
  for (const board of boards) {
    for (const stage of board.data?.progressStages ?? []) {
      names.set(stage.id, stage.name);
    }
  }
  return names;
}

function SectionChip({
  name,
  openTaskCount,
  active,
  canDelete,
  onSelect,
  onRename,
  onDelete,
}: {
  name: string;
  openTaskCount: number;
  active: boolean;
  canDelete: boolean;
  onSelect: () => void;
  onRename: () => void;
  onDelete: () => void;
}) {
  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>
        <button
          type="button"
          aria-pressed={active}
          className={cn(
            SECTION_CHIP,
            active
              ? "border-[#37373b] bg-[#1f1f23] text-foreground"
              : "border-[#232327] text-muted-foreground hover:text-foreground",
          )}
          onClick={onSelect}
        >
          {name}
          <span className="text-[11.5px] tabular-nums text-[#6f6f76]">
            {openTaskCount}
          </span>
        </button>
      </ContextMenuTrigger>
      <ContextMenuContent>
        <ContextMenuItem onSelect={onRename}>Rename</ContextMenuItem>
        {canDelete ? (
          <ContextMenuItem onSelect={onDelete}>Delete</ContextMenuItem>
        ) : null}
      </ContextMenuContent>
    </ContextMenu>
  );
}

function StageRow({
  stage,
  onRename,
  onDelete,
}: {
  stage: SpaceProgressStage;
  onRename: (name: string) => void;
  onDelete: () => void;
}) {
  return (
    <div className="flex items-center gap-1">
      <input
        defaultValue={stage.name}
        aria-label={`Rename ${stage.name}`}
        className="h-7 min-w-0 flex-1 rounded-md border border-border bg-transparent px-2 text-sm outline-none"
        onBlur={(event) => {
          const name = event.target.value.trim();
          if (name && name !== stage.name) onRename(name);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur();
        }}
      />
      <button
        type="button"
        className="h-7 rounded-md px-2 text-xs text-muted-foreground hover:text-foreground"
        onClick={onDelete}
      >
        Delete
      </button>
    </div>
  );
}

function NameForm({
  label,
  buttonText,
  placeholder,
  pending,
  initialValue = "",
  startOpen = false,
  onSubmit,
  onClose,
}: {
  label: string;
  /** Replaces the plus icon. */
  buttonText?: string;
  placeholder: string;
  pending: boolean;
  initialValue?: string;
  startOpen?: boolean;
  onSubmit: (name: string) => void;
  onClose?: () => void;
}) {
  const [open, setOpen] = useState(startOpen);
  const [name, setName] = useState(initialValue);

  function close() {
    setName("");
    setOpen(false);
    onClose?.();
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    onSubmit(trimmed);
    setName("");
    setOpen(false);
  }

  if (!open) {
    return (
      <button
        type="button"
        aria-label={label}
        className={
          buttonText
            ? cn(
                SECTION_CHIP,
                "border-dashed border-[#232327] px-[7px] text-muted-foreground hover:text-foreground",
              )
            : "flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-surface hover:text-foreground"
        }
        onClick={() => setOpen(true)}
      >
        {buttonText ?? <PlusIcon size={14} />}
      </button>
    );
  }

  return (
    <form onSubmit={submit}>
      <input
        autoFocus
        value={name}
        disabled={pending}
        placeholder={placeholder}
        aria-label={placeholder}
        className="h-7 w-32 rounded-md border border-border bg-transparent px-2 text-sm outline-none"
        onChange={(event) => setName(event.target.value)}
        onBlur={() => {
          if (startOpen || name.trim()) return;
          close();
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") close();
        }}
      />
    </form>
  );
}

function stageMode(stages: SpaceProgressStage[], creating: boolean): StageMode {
  if (stages.length === 0) return creating ? "custom" : "none";
  if (creating) return "custom";
  if (isFounderTemplate(stages)) return "founder";
  return "custom";
}

function isFounderTemplate(stages: SpaceProgressStage[]) {
  const template = PROGRESS_STAGE_TEMPLATES.founder;
  return (
    stages.length === template.length &&
    stages.every((stage, index) => stage.name === template[index])
  );
}

const SECTION_CHIP =
  "inline-flex h-[30px] items-center gap-1.5 whitespace-nowrap rounded-lg border px-[11px] text-[12.5px] transition-colors";

const STAGE_MODES: { value: StageMode; label: string }[] = [
  { value: "none", label: "None" },
  { value: "founder", label: "Founder" },
  { value: "custom", label: "Custom" },
];

type StageMode = "none" | "founder" | "custom";
