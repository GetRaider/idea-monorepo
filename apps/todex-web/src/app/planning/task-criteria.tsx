"use client";

import { useEffect, useRef, useState } from "react";
import type { AcceptanceCriterion } from "@repo/api/todex";

import { PlusIcon } from "@components/icons";

import { CriteriaList } from "./criteria-list";
import { TaskTextButton } from "./task-section.ui";
import type { TaskEditor } from "./use-task-editor";

export function TaskCriteria({ editor }: { editor: TaskEditor }) {
  const { criterionDraft, setCriterionDraft } = editor;
  const { items, commit } = useCriteria(editor);

  return (
    <div className="flex flex-col">
      <CriteriaList
        className="-mx-2"
        items={items}
        onChange={commit}
        draft={criterionDraft}
        onDraft={setCriterionDraft}
        emptyLabel="How will you know this task is done? Add 2–3 checks."
      />
      {criterionDraft === null ? (
        <TaskTextButton
          className="mt-1.5 self-start"
          onClick={() => setCriterionDraft("")}
        >
          <PlusIcon size={12} />
          Add criterion
        </TaskTextButton>
      ) : null}
    </div>
  );
}

/** Shows a change at once and saves changes one after another. */
function useCriteria(editor: TaskEditor) {
  const saved = editor.task.acceptanceCriteria;
  const [items, setItems] = useState(saved);
  const itemsRef = useRef(saved);
  const pendingSaves = useRef(0);
  const chain = useRef<Promise<unknown>>(Promise.resolve());

  useEffect(() => {
    if (pendingSaves.current > 0) return;
    itemsRef.current = saved;
    setItems(saved);
  }, [saved]);

  function commit(
    change: (current: AcceptanceCriterion[]) => AcceptanceCriterion[],
  ) {
    itemsRef.current = change(itemsRef.current);
    setItems(itemsRef.current);
    pendingSaves.current += 1;
    chain.current = chain.current
      .then(() => editor.save({ acceptanceCriteria: itemsRef.current }))
      .finally(() => {
        pendingSaves.current -= 1;
      });
  }

  return { items, commit };
}
