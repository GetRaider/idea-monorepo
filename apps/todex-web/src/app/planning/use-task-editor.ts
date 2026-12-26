"use client";

import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { formatEstimation, parseEstimation } from "@repo/api/todex";
import type { Task, UpdateTaskBody } from "@repo/api/todex";

import { compareTasksForNavigation } from "./task-helpers";
import { spaceTasksQueryOptions, useTasks } from "./tasks-provider";

/**
 * Text and pending saves of the open task. The Short panel and the Full page
 * share one editor, so switching between them keeps unsaved text.
 */
export function useTaskEditor(task: Task): TaskEditor {
  const {
    state: { tasks },
    actions: { updateTask },
  } = useTasks();
  const spaceTasks = useQuery(spaceTasksQueryOptions(task.spaceId)).data;
  const [summary, setSummary] = useState(task.summary);
  const [outcome, setOutcome] = useState(task.outcome);
  const [description, setDescription] = useState(task.description);
  const [estimationText, setEstimationText] = useState(
    formatEstimation(task.estimation),
  );
  const [criterionDraft, setCriterionDraft] = useState<string | null>(null);
  const [subtaskDraft, setSubtaskDraft] = useState<string | null>(null);
  const pendingRef = useRef<TaskPatch>({});
  const timerRef = useRef<number | null>(null);
  const updateRef = useRef(updateTask);
  updateRef.current = updateTask;
  const nearbyTasks = spaceTasks ?? tasks;

  function flush() {
    if (timerRef.current != null) window.clearTimeout(timerRef.current);
    timerRef.current = null;
    const body = pendingRef.current;
    if (Object.keys(body).length === 0) return Promise.resolve();
    pendingRef.current = {};
    return updateRef.current(task.id, body, { quiet: true });
  }

  function queue(body: TaskPatch) {
    pendingRef.current = { ...pendingRef.current, ...body };
    if (timerRef.current != null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(
      () => void flush().catch(() => undefined),
      SAVE_DEBOUNCE_MS,
    );
  }

  function save(body: TaskPatch) {
    pendingRef.current = { ...pendingRef.current, ...body };
    return flush().catch(() => undefined);
  }

  useEffect(() => {
    return () => void flush().catch(() => undefined);
  }, []);

  useEffect(() => {
    if (pendingRef.current.summary !== undefined) return;
    setSummary((current) => externalText(current, task.summary));
  }, [task.summary]);

  useEffect(() => {
    if (pendingRef.current.outcome !== undefined) return;
    setOutcome((current) =>
      current.trim() === task.outcome ? current : task.outcome,
    );
  }, [task.outcome]);

  useEffect(() => {
    setEstimationText(formatEstimation(task.estimation));
  }, [task.estimation]);

  return {
    task,
    spaceTasks: nearbyTasks,
    subtasks: nearbyTasks
      .filter((item) => item.parentTaskId === task.id)
      .sort(compareTasksForNavigation),
    summary,
    outcome,
    description,
    estimationText,
    criterionDraft,
    subtaskDraft,
    setCriterionDraft,
    setSubtaskDraft,
    setEstimationText,
    save,
    queue,
    flush: () => void flush().catch(() => undefined),
    isPending: (field) => pendingRef.current[field] !== undefined,
    changeSummary: (next) => {
      setSummary(next);
      const trimmed = next.trim();
      if (trimmed && trimmed !== task.summary) queue({ summary: trimmed });
    },
    commitSummary: () => {
      if (!summary.trim()) {
        setSummary(task.summary);
        delete pendingRef.current.summary;
      }
      void flush().catch(() => undefined);
    },
    changeOutcome: (next) => {
      setOutcome(next);
      queue({ outcome: next.trim() });
    },
    changeDescription: (next) => {
      setDescription(next);
      if (next !== task.description) queue({ description: next });
    },
    commitEstimation: (next) => {
      const estimation = parseEstimation(next);
      if (estimation == null || estimation <= 0) {
        setEstimationText(formatEstimation(task.estimation));
        return;
      }
      if (estimation !== task.estimation) void save({ estimation });
    },
  };
}

/** Takes over a title changed elsewhere, unless the field is being edited. */
function externalText(current: string, saved: string) {
  const trimmed = current.trim();
  return trimmed === "" || trimmed === saved ? current : saved;
}

const SAVE_DEBOUNCE_MS = 600;

type TaskPatch = Omit<UpdateTaskBody, "version">;

export interface TaskEditor {
  task: Task;
  /** Every task of the Space, or the loaded ones until those arrive. */
  spaceTasks: Task[];
  subtasks: Task[];
  summary: string;
  outcome: string;
  description: string;
  estimationText: string;
  /** Null while the add row is closed. */
  criterionDraft: string | null;
  subtaskDraft: string | null;
  setCriterionDraft: (draft: string | null) => void;
  setSubtaskDraft: (draft: string | null) => void;
  setEstimationText: (text: string) => void;
  save: (body: TaskPatch) => Promise<unknown>;
  queue: (body: TaskPatch) => void;
  flush: () => void;
  isPending: (field: keyof TaskPatch) => boolean;
  changeSummary: (next: string) => void;
  commitSummary: () => void;
  changeOutcome: (next: string) => void;
  changeDescription: (next: string) => void;
  commitEstimation: (next: string) => void;
}
