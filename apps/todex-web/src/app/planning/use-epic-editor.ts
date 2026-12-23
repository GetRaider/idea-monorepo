"use client";

import { useEffect, useRef, useState } from "react";
import { TaskStatus } from "@repo/api/todex";
import type { Epic, Task, UpdateEpicBody } from "@repo/api/todex";

import { compareTasksForNavigation } from "./task-helpers";
import { useTasks } from "./tasks-provider";
import { useUpdateEpic } from "./use-update-epic";

/** Text and pending saves of the open epic, shared by its Short and Full view. */
export function useEpicEditor(epic: Epic): EpicEditor {
  const {
    state: { tasks },
  } = useTasks();
  const updateEpic = useUpdateEpic();
  const [name, setName] = useState(epic.name);
  const [description, setDescription] = useState(epic.description);
  const pendingRef = useRef<UpdateEpicBody>({});
  const timerRef = useRef<number | null>(null);
  const epicTasks = tasks
    .filter((task) => task.epicId === epic.id && task.parentTaskId === null)
    .sort(compareTasksForNavigation);

  function flush() {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = null;
    const body = pendingRef.current;
    if (Object.keys(body).length === 0) return;
    pendingRef.current = {};
    updateEpic.mutate(
      { epicId: epic.id, body },
      {
        onError: () => {
          if (!body.name) return;
          setName((current) =>
            current.trim() === body.name ? epic.name : current,
          );
        },
      },
    );
  }

  function queue(body: UpdateEpicBody) {
    pendingRef.current = { ...pendingRef.current, ...body };
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(flush, SAVE_DEBOUNCE_MS);
  }

  const flushRef = useRef(flush);
  flushRef.current = flush;
  useEffect(() => () => flushRef.current(), []);

  return {
    epic,
    tasks: epicTasks,
    doneCount: epicTasks.filter((task) => task.status === TaskStatus.DONE)
      .length,
    name,
    description,
    save: (body) => updateEpic.mutate({ epicId: epic.id, body }),
    changeName: (next) => {
      setName(next);
      const trimmed = next.trim();
      if (trimmed && trimmed !== epic.name) queue({ name: trimmed });
    },
    commitName: () => {
      if (!name.trim()) {
        setName(epic.name);
        delete pendingRef.current.name;
      }
      flush();
    },
    changeDescription: (next) => {
      setDescription(next);
      if (next !== epic.description) queue({ description: next });
    },
  };
}

const SAVE_DEBOUNCE_MS = 600;

export interface EpicEditor {
  epic: Epic;
  /** Its tasks without their subtasks, oldest first. */
  tasks: Task[];
  doneCount: number;
  name: string;
  description: string;
  save: (body: UpdateEpicBody) => void;
  changeName: (next: string) => void;
  commitName: () => void;
  changeDescription: (next: string) => void;
}
