"use client";

import { createContext, use, useRef, useState, type ReactNode } from "react";
import type { Task } from "@repo/api/todex";
import { cn } from "@repo/ui";

import { PlusSquareIcon } from "@components/icons";

import { isLeavingFocus, QuickAddChipGroup } from "./quick-add-chips";
import { quickAddDates, type QuickAddChips } from "./quick-add-draft";
import { useTasks } from "./tasks-provider";

/** Which tasks show their subtasks, and the one a subtask is typed for. */
export function useSubtaskTree(): SubtaskTree {
  const {
    state: { tasks, expandedIds },
    actions: { setExpandedIds },
  } = useTasks();
  const [draftParentId, setDraftParentId] = useState<string | null>(null);

  return {
    expandedIds,
    draftParentId,
    toggleExpanded: (taskId) => {
      if (draftParentId === taskId) setDraftParentId(null);
      setExpandedIds((current) => {
        const next = new Set(current);
        if (!next.delete(taskId)) next.add(taskId);
        return next;
      });
    },
    startSubtask: (taskId) => {
      const task = tasks.find((item) => item.id === taskId);
      if (!task) return;
      // Subtasks have no subtasks, so the new one goes next to this one.
      const parentId = task.parentTaskId ?? task.id;
      setExpandedIds((current) => new Set(current).add(parentId));
      setDraftParentId(parentId);
    },
    closeDraft: () => setDraftParentId(null),
  };
}

export function SubtaskTreeProvider({ tree, children }: SubtaskTreeProps) {
  return (
    <SubtaskTreeContext.Provider value={tree}>
      {children}
    </SubtaskTreeContext.Provider>
  );
}

/** Without a provider nothing unfolds. */
export function useSubtasksOf(taskId: string) {
  const tree = use(SubtaskTreeContext);
  return {
    expanded: tree?.expandedIds.has(taskId) ?? false,
    drafting: tree?.draftParentId === taskId,
    toggleExpanded: () => tree?.toggleExpanded(taskId),
    startSubtask: () => tree?.startSubtask(taskId),
  };
}

/** The new subtask of a card or row whose tree waits for one. */
export function SubtaskDraftInput({
  parentTask,
  className,
}: SubtaskDraftInputProps) {
  const tree = use(SubtaskTreeContext);
  if (!tree || tree.draftParentId !== parentTask.id) return null;
  return (
    <SubtaskDraft
      parentTask={parentTask}
      className={className}
      onClose={tree.closeDraft}
    />
  );
}

/** Names a new subtask. Enter adds it, keeps the chips and waits for the next one. */
export function SubtaskDraft({
  parentTask,
  className,
  onClose,
}: SubtaskDraftProps) {
  const {
    actions: { createTask },
  } = useTasks();
  const titleRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");
  const [chips, setChips] = useState<QuickAddChips>({
    priority: parentTask.priority,
    estimation: parentTask.estimation,
    when: "",
  });

  async function add() {
    const summary = name.trim();
    if (!summary) return;
    setName("");
    const created = await createTask(summary, parentTask.id, {
      priority: chips.priority,
      estimation: chips.estimation,
      spaceId: parentTask.spaceId,
      sectionId: parentTask.sectionId,
      epicId: parentTask.epicId,
      ...quickAddDates(chips.when),
    });
    // A name typed in the meantime wins; the error toast names the lost one.
    if (!created) setName((current) => current || summary);
  }

  return (
    <div
      data-no-dnd=""
      className={cn(
        "flex animate-in flex-wrap items-center gap-2 py-1.5 fade-in slide-in-from-top-1 duration-base ease-out-soft",
        className,
      )}
      onClick={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
      onBlur={(event) => {
        if (!name.trim() && isLeavingFocus(event)) onClose();
      }}
    >
      <div className="flex min-w-40 flex-1 items-center gap-2">
        <PlusSquareIcon size={13} className="shrink-0 text-[#6f6f76]" />
        <input
          ref={titleRef}
          autoFocus
          aria-label="New subtask"
          placeholder="Subtask name, then Enter"
          value={name}
          className="min-w-0 flex-1 bg-transparent text-[13px] text-foreground outline-none placeholder:text-[#5b5b62]"
          onChange={(event) => setName(event.target.value)}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) return;
            if (event.key === "Enter") {
              event.preventDefault();
              void add();
            }
            if (event.key === "Escape") {
              event.stopPropagation();
              onClose();
            }
          }}
        />
      </div>
      <QuickAddChipGroup
        chips={chips}
        onChange={setChips}
        titleRef={titleRef}
      />
    </div>
  );
}

const SubtaskTreeContext = createContext<SubtaskTree | null>(null);

export interface SubtaskTree {
  expandedIds: ReadonlySet<string>;
  draftParentId: string | null;
  toggleExpanded: (taskId: string) => void;
  /** Unfolds the task and opens the name field under it. */
  startSubtask: (taskId: string) => void;
  closeDraft: () => void;
}

interface SubtaskTreeProps {
  tree: SubtaskTree;
  children: ReactNode;
}

interface SubtaskDraftInputProps {
  parentTask: Task;
  className?: string;
}

interface SubtaskDraftProps extends SubtaskDraftInputProps {
  onClose: () => void;
}
