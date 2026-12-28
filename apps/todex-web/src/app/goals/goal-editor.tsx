"use client";

import { useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import type { AcceptanceCriterion, ProseDoc, Space } from "@repo/api/todex";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  Spinner,
  SpinnerRing,
} from "@repo/ui";

import {
  Button,
  ConfirmDialog,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@components/ui";
import { EllipsisIcon, PlusIcon } from "@components/icons";
import { usePageCrumbs } from "@/components/shell";
import { toast } from "@lib/toast";
import { todexClient } from "@lib/todex-client";
import { docsSectionClassName } from "../knowledge/doc-collection";
import {
  EditorTemplateButton,
  type TemplateTarget,
} from "../knowledge/templates/template-menu";
import { CriteriaList } from "../planning/criteria-list";
import { GrowingTextarea } from "../planning/growing-textarea";
import { SpaceTile } from "../planning/space-tile";
import { TaskDescriptionEditor } from "../planning/task-description-editor";
import {
  highlightedCardClassName,
  TaskCard,
  TaskTextButton,
} from "../planning/task-section.ui";
import { GoalActivityCard } from "./goal-activity";
import { GoalPriorityCard, GoalStatusCard, GoalWhenCard } from "./goal-details";
import { formatGoalDate, goalPeriodLabel } from "./goal-periods";
import { goalProgress } from "./goal-progress";
import { GoalTasks } from "./goal-tasks";
import {
  GoalBar,
  GoalPriorityLabel,
  GoalStatusGlyph,
  MetaDot,
} from "./goal.ui";
import { GOAL_STATUS_LABEL } from "./goal-status";
import { useGoalDraft, type GoalDraft } from "./use-goal-draft";

export function GoalEditor({ goalId }: { goalId: string }) {
  const { goal, draft, change, discard, isSaving, isLoading, isMissing } =
    useGoalDraft(goalId);
  usePageCrumbs(
    goal ? [{ label: "Goals", href: "/goals" }, { label: goal.title }] : null,
    { kind: "goal", id: goalId },
  );

  if (isMissing) {
    return (
      <section className={docsSectionClassName()}>
        <p className="text-sm text-muted-foreground">
          This goal is unavailable.
        </p>
      </section>
    );
  }

  if (isLoading || !goal || !draft) {
    return (
      <section className={docsSectionClassName()}>
        <Spinner delay={150} className="flex-1" />
      </section>
    );
  }

  return (
    <section className={docsSectionClassName()}>
      <GoalContent
        goalId={goalId}
        draft={draft}
        savedAt={goal.updatedAt}
        onChange={change}
        actions={
          <>
            {isSaving ? (
              <SpinnerRing className="size-4 border-2" aria-label="Saving" />
            ) : null}
            <GoalMenu goalId={goalId} title={draft.title} onDelete={discard} />
          </>
        }
      />
    </section>
  );
}

/** The goal page itself, for a saved goal or a new one. */
export function GoalContent({
  goalId,
  draft,
  savedAt,
  onChange,
  actions,
}: GoalContentProps) {
  const descriptionRef = useRef<TemplateTarget>(null);
  const spacesQuery = useQuery({
    queryKey: ["boards"],
    queryFn: () => todexClient.spaces.list(),
  });
  const tasksQuery = useQuery({
    queryKey: ["tasks", "workspace"],
    queryFn: listWorkspaceTasks,
  });
  const spaces = spacesQuery.data ?? [];
  const epicQueries = useQueries({
    queries: spaces.map((space) => ({
      queryKey: ["epics", space.id],
      queryFn: () => todexClient.epics.list(space.id),
    })),
  });
  const tasks = tasksQuery.data ?? [];
  const space = spaces.find((item) => item.id === draft.spaceId);
  const progress = goalProgress(
    tasks
      .filter((task) => draft.linkedTaskIds.includes(task.id))
      .map((task) => task.status),
  );
  const criteriaMet = metCount(draft.successCriteria);

  return (
    <>
      <header className="flex shrink-0 items-start gap-4">
        <GrowingTextarea
          aria-label="Title"
          autoFocus={goalId === null}
          value={draft.title}
          placeholder="Goal title"
          className="flex-1 text-[26px] font-bold leading-[34px] tracking-[-0.022em]"
          onChange={(event) => onChange({ title: event.target.value })}
          onKeyDown={(event) => {
            if (event.key !== "Enter") return;
            event.preventDefault();
            event.currentTarget.blur();
          }}
        />
        <span className="flex h-[34px] shrink-0 items-center gap-2">
          {actions}
        </span>
      </header>
      <div className="mb-6 mt-2 flex shrink-0 flex-wrap items-center gap-2 text-[13px] text-muted-foreground">
        {space ? (
          <>
            <GoalSpaceMenu
              space={space}
              spaces={spaces}
              onSelect={(spaceId) => onChange({ spaceId })}
            />
            <MetaDot />
          </>
        ) : null}
        <GoalStatusGlyph status={draft.status} />
        <span className="text-foreground">
          {GOAL_STATUS_LABEL[draft.status]}
        </span>
        <MetaDot />
        <GoalPriorityLabel priority={draft.priority} />
        <MetaDot />
        <span>
          {draft.deadline
            ? `Due ${formatGoalDate(draft.deadline, new Date().getFullYear())}`
            : "No due date"}
        </span>
        <MetaDot />
        <span>{goalPeriodLabel(draft.year, draft.quarter)}</span>
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-4">
          <TaskCard
            title="Progress"
            contentClassName={highlightedCardClassName}
            header={
              <span className="ml-auto text-[12.5px] tabular-nums text-muted-foreground">
                {progress.completedTasks} of {progress.totalTasks} tasks ·{" "}
                {criteriaMet} of {draft.successCriteria.length} criteria met
              </span>
            }
          >
            <div className="flex flex-col gap-2.5 p-4">
              <span className="text-2xl font-bold leading-none tabular-nums">
                {progress.progressPercent}%
              </span>
              <GoalBar
                percent={progress.progressPercent}
                color={space?.color ?? "#a5a9b0"}
              />
            </div>
          </TaskCard>
          <TaskCard
            title="Description"
            header={
              <EditorTemplateButton
                className="ml-auto"
                editorRef={descriptionRef}
              />
            }
          >
            <div className="px-4 py-3.5">
              <TaskDescriptionEditor
                key={goalId ?? "new"}
                ref={descriptionRef}
                appearance="plain"
                content=""
                contentClassName="min-h-16"
                placeholder="What is this goal and why does it matter? Type / for blocks, @ to mention"
                excludeDocId={goalId ?? undefined}
                document={withParagraph(draft.why)}
                onDocumentChange={(why) => onChange({ why })}
              />
            </div>
          </TaskCard>
          <CriteriaCard
            title="Success criteria"
            emptyLabel="How will you know this goal is achieved?"
            items={draft.successCriteria}
            onChange={(successCriteria) => onChange({ successCriteria })}
          />
          <CriteriaCard
            title="Preconditions"
            emptyLabel="What must be true before you can work on it?"
            items={draft.preconditions}
            onChange={(preconditions) => onChange({ preconditions })}
          />
          <GoalTasks
            spaceId={draft.spaceId}
            tasks={tasks}
            epics={epicQueries.flatMap((query) => query.data ?? [])}
            spaces={spaces}
            isLoading={tasksQuery.isPending}
            linkedTaskIds={draft.linkedTaskIds}
            onChange={(linkedTaskIds) => onChange({ linkedTaskIds })}
          />
          {goalId && savedAt ? (
            <GoalActivityCard goalId={goalId} savedAt={savedAt} />
          ) : null}
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <GoalStatusCard draft={draft} onChange={onChange} />
          <GoalPriorityCard draft={draft} onChange={onChange} />
          <GoalWhenCard draft={draft} onChange={onChange} />
        </div>
      </div>
    </>
  );
}

function GoalMenu({ goalId, title, onDelete }: GoalMenuProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [isDeleting, setIsDeleting] = useState(false);
  const remove = useMutation({
    mutationFn: () => todexClient.docs.remove(goalId),
    onMutate: onDelete,
    onSuccess: async () => {
      router.push("/goals");
      await queryClient.invalidateQueries({ queryKey: ["docs"] });
    },
    onError: () => toast.error("Could not delete the goal"),
  });

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            size="icon"
            variant="ghost"
            className="size-8 text-muted-foreground"
            aria-label="Goal actions"
          >
            <EllipsisIcon size={16} />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => setIsDeleting(true)}>
            Delete goal
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {isDeleting ? (
        <ConfirmDialog
          title="Delete goal"
          description={`Delete "${title}"?`}
          confirmLabel="Delete"
          onClose={() => setIsDeleting(false)}
          onConfirm={async () => {
            await remove.mutateAsync();
          }}
        />
      ) : null}
    </>
  );
}

function GoalSpaceMenu({ space, spaces, onSelect }: GoalSpaceMenuProps) {
  const userSpaces = spaces.filter((item) => !item.isInbox);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={`Space: ${space.name}. Move to another Space`}
          className="flex min-w-0 items-center gap-2 rounded-md hover:text-foreground"
        >
          <SpaceTile space={space} size={18} />
          <span className="truncate">{space.name}</span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        {userSpaces.map((item) => (
          <DropdownMenuItem
            key={item.id}
            disabled={item.id === space.id}
            onSelect={() => onSelect(item.id)}
          >
            <SpaceTile space={item} size={16} />
            {item.name}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function CriteriaCard({
  title,
  emptyLabel,
  items,
  onChange,
}: CriteriaCardProps) {
  const [draft, setDraft] = useState<string | null>(null);

  return (
    <TaskCard
      title={title}
      header={
        <>
          <span className="ml-2 text-[13px] tabular-nums text-[#6f6f76]">
            {metCount(items)}/{items.length}
          </span>
          <TaskTextButton
            aria-label={`Add to ${title}`}
            className="ml-auto"
            onClick={() => setDraft("")}
          >
            <PlusIcon size={12} />
            Add
          </TaskTextButton>
        </>
      }
    >
      <CriteriaList
        className="p-2"
        items={items}
        onChange={(update) => onChange(update(items))}
        draft={draft}
        onDraft={setDraft}
        emptyLabel={emptyLabel}
      />
    </TaskCard>
  );
}

function metCount(criteria: AcceptanceCriterion[]) {
  return criteria.filter((criterion) => criterion.done).length;
}

async function listWorkspaceTasks() {
  const spaces = await todexClient.spaces.list();
  const groups = await Promise.all(
    spaces.map((space) => todexClient.tasks.list({ spaceId: space.id })),
  );
  return groups.flat();
}

function withParagraph(document: ProseDoc): ProseDoc {
  if ((document.content ?? []).length > 0) return document;
  return { type: "doc", content: [{ type: "paragraph" }] };
}

interface GoalContentProps {
  /** Null until the goal is created. */
  goalId: string | null;
  draft: GoalDraft;
  savedAt?: string;
  onChange: (patch: Partial<GoalDraft>) => void;
  actions: ReactNode;
}

interface GoalMenuProps {
  goalId: string;
  title: string;
  /** Runs before the goal is deleted. */
  onDelete: () => void;
}

interface GoalSpaceMenuProps {
  space: Space;
  spaces: Space[];
  onSelect: (spaceId: string) => void;
}

interface CriteriaCardProps {
  title: string;
  emptyLabel: string;
  items: AcceptanceCriterion[];
  onChange: (items: AcceptanceCriterion[]) => void;
}
