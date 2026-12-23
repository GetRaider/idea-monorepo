"use client";

import { useEffect, useState } from "react";
import type { AcceptanceCriterion } from "@repo/api/todex";
import { cn } from "@repo/ui";

import { Checkbox } from "@components/ui";
import { CloseIcon } from "@components/icons";

import { GrowingTextarea } from "./growing-textarea";

/** Editable checks. A `draft` of null hides the line for a new one. */
export function CriteriaList({
  items,
  onChange,
  draft,
  onDraft,
  emptyLabel,
  round = false,
  className,
}: CriteriaListProps) {
  function addDraft() {
    const text = draft?.trim();
    if (!text) return;
    onChange((current) => [
      ...current,
      { id: crypto.randomUUID(), text, done: false },
    ]);
    onDraft("");
  }

  return (
    <div className={cn("flex flex-col", className)}>
      {items.map((criterion) => (
        <CriterionRow
          key={criterion.id}
          criterion={criterion}
          round={round}
          onChange={(change) =>
            onChange((current) =>
              current.map((item) =>
                item.id === criterion.id ? { ...item, ...change } : item,
              ),
            )
          }
          onRemove={() =>
            onChange((current) =>
              current.filter((item) => item.id !== criterion.id),
            )
          }
        />
      ))}
      {items.length === 0 && draft === null ? (
        <p className="px-2 py-[7px] text-[13.5px] text-[#5b5b62]">
          {emptyLabel}
        </p>
      ) : null}
      {draft === null ? null : (
        <form
          className="flex items-center gap-2.5 px-2 py-[7px]"
          onSubmit={(event) => {
            event.preventDefault();
            addDraft();
          }}
        >
          <Checkbox
            disabled
            aria-hidden
            className={cn("opacity-50", round && "rounded-full")}
          />
          <input
            autoFocus
            aria-label="New criterion"
            placeholder="Describe it and press Enter"
            value={draft}
            className="min-w-0 flex-1 bg-transparent text-[13.5px] outline-none placeholder:text-[#5b5b62]"
            onChange={(event) => onDraft(event.target.value)}
            onBlur={() => {
              if (!draft.trim()) onDraft(null);
            }}
            onKeyDown={(event) => {
              if (event.key !== "Escape") return;
              event.stopPropagation();
              onDraft(null);
            }}
          />
        </form>
      )}
    </div>
  );
}

function CriterionRow({
  criterion,
  round,
  onChange,
  onRemove,
}: CriterionRowProps) {
  const [text, setText] = useState(criterion.text);
  useEffect(() => setText(criterion.text), [criterion.text]);

  return (
    <div className="group flex items-start gap-2.5 rounded-[7px] px-2 py-[7px] hover:bg-[#1c1c20]">
      <Checkbox
        checked={criterion.done}
        aria-label={`Mark "${criterion.text}" done`}
        className={cn("mt-0.5", round && "rounded-full")}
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

interface CriteriaListProps {
  items: AcceptanceCriterion[];
  onChange: (
    change: (current: AcceptanceCriterion[]) => AcceptanceCriterion[],
  ) => void;
  draft: string | null;
  onDraft: (draft: string | null) => void;
  emptyLabel: string;
  /** Round checks, as the Short view shows them. */
  round?: boolean;
  className?: string;
}

interface CriterionRowProps {
  criterion: AcceptanceCriterion;
  round: boolean;
  onChange: (change: Partial<AcceptanceCriterion>) => void;
  onRemove: () => void;
}
