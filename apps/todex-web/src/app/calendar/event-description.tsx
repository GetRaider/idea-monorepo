"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { templateText } from "@repo/api/todex";
import { cn } from "@repo/ui";

import { toast } from "@lib/toast";

import {
  EditorTemplateButton,
  type TemplateTarget,
} from "../knowledge/templates/template-menu";
import type { Template } from "../knowledge/templates/use-templates";
import {
  mentionEmptyLabel,
  mentionMenuItems,
  readMentionTrigger,
  type MentionMenuEntry,
  type MentionTrigger,
} from "../planning/editor-mentions";
import {
  MentionMenu,
  useMentionCandidates,
} from "../planning/editor-mentions.ui";

/** Plain text, as calendars store it: templates and mentions go in as text. */
export function EventDescription({
  value,
  locked,
  onChange,
}: EventDescriptionProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [trigger, setTrigger] = useState<MentionTrigger | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const candidates = useMentionCandidates();
  const items = trigger
    ? mentionMenuItems(candidates, trigger.query, { includeEvents: false })
    : [];

  /** Goes through the browser, so ⌘Z takes it back like typed text. */
  function insert(text: string, replacedLength = 0) {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const { selectionStart, selectionEnd } = textarea;
    const start = selectionStart - replacedLength;
    const nextLength = value.length - (selectionEnd - start) + text.length;
    if (nextLength > DESCRIPTION_LIMIT) {
      toast.error(
        `A description holds up to ${DESCRIPTION_LIMIT.toLocaleString("en-US")} characters`,
      );
      return;
    }
    textarea.focus();
    textarea.setSelectionRange(start, selectionEnd);
    document.execCommand("insertText", false, text);
  }

  function insertTemplate({ content }: Template) {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const before = value.slice(0, textarea.selectionStart);
    const after = value.slice(textarea.selectionEnd);
    insert(
      [
        before && !before.endsWith("\n") ? "\n" : "",
        templateText(content),
        after && !after.startsWith("\n") ? "\n" : "",
      ].join(""),
    );
  }
  const templateTargetRef = useRef<TemplateTarget | null>(null);
  templateTargetRef.current = { insertTemplate };

  function readTrigger() {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const line = textarea.value
      .slice(0, textarea.selectionStart)
      .split("\n")
      .at(-1);
    setTrigger(readMentionTrigger(line ?? ""));
    setActiveIndex(0);
  }

  function pick(item: MentionMenuEntry) {
    if (!trigger) return;
    setTrigger(null);
    if (item.kind === "scope") {
      insert(`@${item.token} `, trigger.length);
      return;
    }
    const link = item.href ? ` ${window.location.origin}${item.href}` : "";
    insert(`${item.label}${link} `, trigger.length);
  }

  function onKeyDown(event: KeyboardEvent) {
    if (!trigger) return;
    if (event.key === "Escape") {
      event.preventDefault();
      setTrigger(null);
      return;
    }
    if (items.length === 0) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : items.length - 1;
      setActiveIndex((activeIndex + step) % items.length);
      return;
    }
    const active = items[activeIndex];
    if (active && (event.key === "Enter" || event.key === "Tab")) {
      event.preventDefault();
      pick(active);
    }
  }

  return (
    <div className="relative">
      <textarea
        ref={textareaRef}
        value={value}
        disabled={locked}
        maxLength={DESCRIPTION_LIMIT}
        aria-label="Description"
        placeholder={
          locked ? "No description" : "Add description, @ to mention…"
        }
        className={cn(
          "min-h-24 w-full resize-y rounded-md bg-transparent px-1.5 text-sm text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-60",
          !locked && "pr-8",
        )}
        onChange={(event) => {
          onChange(event.target.value);
          readTrigger();
        }}
        onClick={readTrigger}
        onBlur={() => setTrigger(null)}
        onKeyDown={onKeyDown}
      />
      {locked ? null : (
        <EditorTemplateButton
          editorRef={templateTargetRef}
          className="absolute right-1 top-0.5 my-0"
        />
      )}
      {trigger && !locked ? (
        <MentionMenu
          activeIndex={activeIndex}
          items={items}
          bottom={(textareaRef.current?.offsetHeight ?? 0) + 4}
          left={0}
          emptyLabel={mentionEmptyLabel(trigger.query)}
          onSelect={pick}
        />
      ) : null}
    </div>
  );
}

const DESCRIPTION_LIMIT = 20_000;

interface EventDescriptionProps {
  value: string;
  locked: boolean;
  onChange: (value: string) => void;
}
