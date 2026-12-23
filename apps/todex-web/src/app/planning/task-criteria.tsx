"use client";

import { useEffect, useRef, useState } from "react";
import type { AcceptanceCriterion } from "@repo/api/todex";
import { Checkbox, cn } from "@repo/ui";

import { CloseIcon, PlusIcon } from "@components/icons";

import { GrowingTextarea } from "./growing-textarea";
import { TaskTextButton } from "./task-section.ui";
import type { TaskEditor } from "./use-task-editor";

export function TaskCriteria({ editor }: { editor: TaskEditor }) {
  const { criterionDraft, setCriterionDraft } = editor;
  const { items, commit } = useCriteria(editor);

  function addDraft() {
    const text = criterionDraft?.trim();
    if (!text) return;
    commit((current) => [
      ...current,
      { id: crypto.randomUUID(), text, done: false },
    ]);
    setCriterionDraft("");
  }

  return (
    <div className="flex flex-col">
      {items.map((criterion) => (
        <CriterionRow
          key={criterion.id}
          criterion={criterion}
          onChange={(change) =>
            commit((current) =>
              current.map((item) =>
                item.id === criterion.id ? { ...item, ...change } : item,
              ),
            )
          }
          onRemove={() =>
            commit((current) =>
              current.filter((item) => item.id !== criterion.id),
            )
          }
        />
      ))}
      {items.length === 0 && criterionDraft === null ? (
        <p className="pb-1 text-[13.5px] text-[#5b5b62]">
          How will you know this task is done? Add 2–3 checks.
        </p>
      ) : null}
      {criterionDraft === null ? (
        <TaskTextButton
          className="mt-1.5 self-start"
          onClick={() => setCriterionDraft("")}
        >
          <PlusIcon size={12} />
          Add criterion
        </TaskTextButton>
      ) : (
        <form
          className="-mx-2 flex items-center gap-2.5 px-2 py-[7px]"
          onSubmit={(event) => {
            event.preventDefault();
            addDraft();
          }}
        >
          <Checkbox disabled aria-hidden className="opacity-50" />
          <input
            autoFocus
            aria-label="New criterion"
            placeholder="Describe a criterion and press Enter"
            value={criterionDraft}
            className="min-w-0 flex-1 bg-transparent text-[13.5px] outline-none placeholder:text-[#5b5b62]"
            onChange={(event) => setCriterionDraft(event.target.value)}
            onBlur={() => {
              if (!criterionDraft.trim()) setCriterionDraft(null);
            }}
            onKeyDown={(event) => {
              if (event.key !== "Escape") return;
              event.stopPropagation();
              setCriterionDraft(null);
            }}
          />
        </form>
      )}
    </div>
  );
}

function CriterionRow({ criterion, onChange, onRemove }: CriterionRowProps) {
  const [text, setText] = useState(criterion.text);
  useEffect(() => setText(criterion.text), [criterion.text]);

  return (
    <div className="group -mx-2 flex items-start gap-2.5 rounded-[7px] px-2 py-[7px] hover:bg-[#1c1c20]">
      <Checkbox
        checked={criterion.done}
        aria-label={`Mark "${criterion.text}" done`}
        className="mt-0.5"
        onCheckedChange={(checked) => onChange({ done: checked === true })}
      />
      <GrowingTextarea
        aria-label="Criterion"
        value={text}
        className={cn(
          "flex-1 text-[13.5px] leading-5",
          criterion.done && "text-muted-foreground line-through",
        )}
        onChange={(event) => setText(event.target.value)}
        onBlur={() => {
          const trimmed = text.trim();
          if (!trimmed) setText(criterion.text);
          else if (trimmed !== criterion.text) onChange({ text: trimmed });
        }}
        onKeyDown={(event) => {
          if (event.key !== "Enter") return;
          event.preventDefault();
          event.currentTarget.blur();
        }}
      />
      <button
        type="button"
        aria-label={`Remove "${criterion.text}"`}
        className="flex size-5 shrink-0 items-center justify-center rounded text-[#6f6f76] opacity-0 hover:text-foreground focus-visible:opacity-100 group-hover:opacity-100"
        onClick={onRemove}
      >
        <CloseIcon size={12} />
      </button>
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

interface CriterionRowProps {
  criterion: AcceptanceCriterion;
  onChange: (change: Partial<AcceptanceCriterion>) => void;
  onRemove: () => void;
}
