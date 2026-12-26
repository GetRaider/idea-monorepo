"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { AcceptanceCriterion } from "@repo/api/todex";

import { PlusSquareIcon } from "@components/icons";

import { CriteriaList } from "./criteria-list";
import { TaskTextButton } from "./task-section.ui";
import type { TaskEditor } from "./use-task-editor";

/** `compact` is the Short view: a progress bar and round checks. */
export function TaskCriteria({
  editor,
  compact = false,
}: {
  editor: TaskEditor;
  compact?: boolean;
}) {
  const { criterionDraft, setCriterionDraft } = editor;
  const { items, commit } = useCriteria(editor);

  return (
    <div className="flex flex-col">
      {compact && items.length > 0 ? (
        <div className="mb-2 h-[3px] overflow-hidden rounded-sm bg-[#232327]">
          <div
            className="h-full w-[var(--criteria-done)] bg-[#8fe0a8]"
            style={
              {
                "--criteria-done": `${(items.filter((item) => item.done).length / items.length) * 100}%`,
              } as CSSProperties
            }
          />
        </div>
      ) : null}
      <CriteriaList
        round={compact}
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
          <PlusSquareIcon size={14} />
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
