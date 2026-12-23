"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { DocTemplate } from "@repo/api/todex";
import { SpinnerRing } from "@repo/ui";

import { usePageCrumbs } from "@/components/shell";
import { toast } from "@lib/toast";
import { todexClient } from "@lib/todex-client";

import { GrowingTextarea } from "../../planning/growing-textarea";
import {
  UNTITLED,
  singleLineTitle,
  titleForEditing,
  titleForSaving,
} from "../doc-title";
import { KnowledgeContentEditor } from "../knowledge-content-editor";
import { TemplateMenuButton, UseTemplateButton } from "./template-actions";
import { TEMPLATES_PATH } from "./template-menu";
import { TEMPLATES_QUERY_KEY, type Template } from "./use-templates";

/** Name, description and content of an own template; changes save shortly after. */
export function TemplateEditor({ template }: { template: DocTemplate }) {
  const router = useRouter();
  const { draft, change, discard, isSaving } = useTemplateDraft(template);
  const name = titleForSaving(draft.name);
  usePageCrumbs([
    { label: "Knowledge", href: "/knowledge" },
    { label: "Templates", href: TEMPLATES_PATH },
    { label: name },
  ]);

  return (
    <>
      <header className="flex shrink-0 items-start gap-4">
        <GrowingTextarea
          aria-label="Name"
          value={draft.name}
          placeholder={UNTITLED}
          maxLength={200}
          className="flex-1 text-[26px] font-bold leading-[34px] tracking-[-0.022em]"
          onChange={(event) =>
            change({ name: singleLineTitle(event.target.value) })
          }
          onKeyDown={(event) => {
            if (event.key !== "Enter") return;
            event.preventDefault();
            event.currentTarget.blur();
          }}
        />
        <span className="flex h-[34px] shrink-0 items-center gap-2">
          {isSaving ? (
            <SpinnerRing className="size-4 border-2" aria-label="Saving" />
          ) : null}
          <UseTemplateButton template={{ ...draft, name }} />
          <TemplateMenuButton
            template={{ ...draft, name }}
            isOwn
            isEditorOpen
            onDelete={() => {
              discard();
              router.push(TEMPLATES_PATH);
            }}
          />
        </span>
      </header>
      <div className="mb-6 mt-2 border-b border-white/[0.06] pb-5">
        <GrowingTextarea
          aria-label="Description"
          value={draft.description}
          placeholder="What is this template for?"
          maxLength={500}
          className="text-[13px] leading-5 text-muted-foreground"
          onChange={(event) =>
            change({ description: singleLineTitle(event.target.value) })
          }
        />
      </div>
      <div className="max-w-[720px] pb-20">
        <KnowledgeContentEditor
          docId={template.id}
          canHoldDatabase={false}
          canMention={false}
          document={draft.content}
          onChange={(content) => change({ content })}
        />
      </div>
    </>
  );
}

function useTemplateDraft(template: DocTemplate) {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<Template>(() => ({
    ...template,
    name: titleForEditing(template.name),
  }));
  const unsavedRef = useRef<TemplatePatch>({});
  const timerRef = useRef<number | undefined>(undefined);
  const save = useMutation({
    mutationFn: (patch: TemplatePatch) =>
      todexClient.docTemplates.update(template.id, patch),
    // One at a time, so an older save never lands after a newer one.
    scope: { id: `doc-template-${template.id}` },
    onSuccess: (updated) => {
      queryClient.setQueryData<DocTemplate[]>(TEMPLATES_QUERY_KEY, (current) =>
        current?.map((item) => (item.id === updated.id ? updated : item)),
      );
    },
    onError: () => toast.error("Could not save the template"),
  });

  function flush() {
    window.clearTimeout(timerRef.current);
    const patch = unsavedRef.current;
    unsavedRef.current = {};
    if (Object.keys(patch).length > 0) save.mutate(patch);
  }
  const flushRef = useRef(flush);
  flushRef.current = flush;

  useEffect(() => () => flushRef.current(), []);

  return {
    draft,
    change: (patch: TemplatePatch) => {
      setDraft((current) => ({ ...current, ...patch }));
      unsavedRef.current = {
        ...unsavedRef.current,
        ...patch,
        ...(patch.name !== undefined
          ? { name: titleForSaving(patch.name) }
          : {}),
      };
      window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(
        () => flushRef.current(),
        SAVE_DELAY_MS,
      );
    },
    /** Drops what is not saved yet, for a template that is being deleted. */
    discard: () => {
      window.clearTimeout(timerRef.current);
      unsavedRef.current = {};
    },
    isSaving: save.isPending,
  };
}

const SAVE_DELAY_MS = 400;

type TemplatePatch = Partial<Omit<Template, "id">>;
