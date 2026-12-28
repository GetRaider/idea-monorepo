"use client";

import type { Ref } from "react";
import type { ProseDoc } from "@repo/api/todex";

import { TaskDescriptionEditor } from "../planning/task-description-editor";
import type { TemplateTarget } from "./templates/template-menu";

export function KnowledgeContentEditor({
  ref,
  docId,
  canHoldDatabase,
  canMention,
  document,
  onChange,
}: {
  ref?: Ref<TemplateTarget>;
  docId: string;
  canHoldDatabase: boolean;
  canMention?: boolean;
  document: ProseDoc;
  onChange: (next: ProseDoc) => void;
}) {
  return (
    <TaskDescriptionEditor
      key={docId}
      ref={ref}
      content=""
      appearance="plain"
      knowledgeMode
      canMention={canMention}
      knowledgeHostDocId={canHoldDatabase ? docId : undefined}
      excludeDocId={docId}
      document={
        (document.content ?? []).length > 0
          ? document
          : { type: "doc", content: [{ type: "paragraph" }] }
      }
      onDocumentChange={onChange}
    />
  );
}
