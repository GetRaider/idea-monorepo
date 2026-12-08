"use client";

import type { ProseDoc } from "@repo/api/todex";

import { TaskDescriptionEditor } from "../planning/task-description-editor";

export function KnowledgeContentEditor({
  docId,
  canHoldDatabase,
  document,
  onChange,
}: {
  docId: string;
  canHoldDatabase: boolean;
  document: ProseDoc;
  onChange: (next: ProseDoc) => void;
}) {
  return (
    <TaskDescriptionEditor
      key={docId}
      content=""
      appearance="plain"
      knowledgeMode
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
