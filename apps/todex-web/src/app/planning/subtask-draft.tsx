"use client";

import { createContext, use, useState, type ReactNode } from "react";
import { cn } from "@repo/ui";

import { PlusSquareIcon } from "@components/icons";

import { useTasks } from "./tasks-provider";

/** Which tasks show their subtasks, and the one a subtask is typed for. */
export function useSubtaskTree(): SubtaskTree {
  const {
    state: { tasks },
    actions: { createTask },
  } = useTasks();
  const [expandedIds, setExpandedIds] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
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
    createSubtask: async (parentTaskId, summary) => {
      const parent = tasks.find((task) => task.id === parentTaskId);
      if (!parent) return false;
      return createTask(summary, parentTaskId, {
        estimation: parent.estimation,
        spaceId: parent.spaceId,
        sectionId: parent.sectionId,
        epicId: parent.epicId,
        scheduleDate: null,
      });
    },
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

/** Names a new subtask. Enter adds it and waits for the next one. */
export function SubtaskDraftInput({
  parentTaskId,
  className,
}: SubtaskDraftInputProps) {
  const tree = use(SubtaskTreeContext);
  const [name, setName] = useState("");
  if (!tree || tree.draftParentId !== parentTaskId) return null;

  async function add() {
    const summary = name.trim();
    if (!summary || !tree) return;
    setName("");
    const created = await tree.createSubtask(parentTaskId, summary);
    // A name typed in the meantime wins; the error toast names the lost one.
    if (!created) setName((current) => current || summary);
  }

  return (
    <div
      data-no-dnd=""
      className={cn(
        "flex animate-in items-center gap-2 fade-in slide-in-from-top-1 duration-base ease-out-soft",
        className,
      )}
      onClick={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
    >
      <PlusSquareIcon size={13} className="shrink-0 text-[#6f6f76]" />
      <input
        autoFocus
        aria-label="New subtask"
        placeholder="Subtask name, then Enter"
        value={name}
        className="min-w-0 flex-1 bg-transparent text-[13px] text-foreground outline-none placeholder:text-[#5b5b62]"
        onChange={(event) => setName(event.target.value)}
        onBlur={() => {
          if (!name.trim()) tree.closeDraft();
        }}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing) return;
          if (event.key === "Enter") {
            event.preventDefault();
            void add();
          }
          if (event.key === "Escape") {
            event.stopPropagation();
            tree.closeDraft();
          }
        }}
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
  /** Resolves to false when the subtask was not created. */
  createSubtask: (parentTaskId: string, summary: string) => Promise<boolean>;
}

interface SubtaskTreeProps {
  tree: SubtaskTree;
  children: ReactNode;
}

interface SubtaskDraftInputProps {
  parentTaskId: string;
  className?: string;
}
