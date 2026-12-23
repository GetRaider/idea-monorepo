"use client";

import { useState } from "react";
import Link from "next/link";
import type { Space } from "@repo/api/todex";

import { PageHeader } from "@/components/shell";
import { EmptyState } from "@components/empty-state";
import { PlusIcon, TemplateIcon } from "@components/icons";
import { Button } from "@components/ui";

import { MetaDot } from "../../planning/goals/goal.ui";
import {
  TaskCard,
  TaskLineNote,
  TaskTextButton,
} from "../../planning/task-section.ui";
import { docsSectionClassName } from "../doc-collection";
import { KnowledgeActions } from "../docs-header";
import { useDocs } from "../docs-provider";
import { KnowledgeTabs } from "../knowledge-tabs";
import { NewTemplateDialog } from "./new-template-dialog";
import {
  TemplateMenuButton,
  UseTemplateButton,
  templateHref,
} from "./template-actions";
import {
  useBuiltInTemplates,
  useOwnTemplates,
  type Template,
} from "./use-templates";

export default function TemplatesPage() {
  const {
    state: { spaces },
  } = useDocs();
  const ownQuery = useOwnTemplates();
  const { builtInTemplates, hiddenCount, isSaving, restoreAll } =
    useBuiltInTemplates();
  const [isCreating, setIsCreating] = useState(false);
  const ownTemplates = ownQuery.data ?? [];
  const count = builtInTemplates.length + ownTemplates.length;

  return (
    <section className={docsSectionClassName()}>
      <PageHeader title="Knowledge" actions={<KnowledgeActions hideView />}>
        <KnowledgeTabs />
      </PageHeader>
      <TaskCard
        title="Document templates"
        header={
          <>
            <span className="ml-2 text-[13px] tabular-nums text-[#6f6f76]">
              {count}
            </span>
            <span className="ml-auto flex items-center gap-4">
              {hiddenCount > 0 ? (
                <TaskTextButton disabled={isSaving} onClick={restoreAll}>
                  Restore built-in
                </TaskTextButton>
              ) : null}
              <TaskTextButton onClick={() => setIsCreating(true)}>
                <PlusIcon size={12} />
                New template
              </TaskTextButton>
            </span>
          </>
        }
      >
        <ul className="divide-y divide-[#222226]">
          {builtInTemplates.map((template) => (
            <TemplateRow key={template.id} template={template} />
          ))}
          {ownTemplates.map((template) => (
            <TemplateRow
              key={template.id}
              template={template}
              isOwn
              space={spaces.find((space) => space.id === template.spaceId)}
            />
          ))}
        </ul>
        {ownQuery.isError ? (
          <TaskLineNote>Your own templates are unavailable</TaskLineNote>
        ) : count === 0 && ownQuery.data ? (
          <EmptyState
            icon={TemplateIcon}
            title="No templates"
            text="A template is a doc structure you reuse: a brief, a review, meeting notes."
          >
            <Button onClick={() => setIsCreating(true)}>New template</Button>
          </EmptyState>
        ) : null}
      </TaskCard>
      {isCreating ? (
        <NewTemplateDialog onClose={() => setIsCreating(false)} />
      ) : null}
    </section>
  );
}

function TemplateRow({ template, isOwn = false, space }: TemplateRowProps) {
  return (
    <li className="relative flex min-h-[58px] items-center gap-3 px-4 py-2 hover:bg-white/[0.02]">
      <TemplateIcon size={15} className="shrink-0" />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        {isOwn ? (
          <Link
            href={templateHref(template.id)}
            className="truncate text-[13.5px] font-medium leading-tight outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring"
          >
            {template.name}
          </Link>
        ) : (
          <span className="truncate text-[13.5px] font-medium leading-tight">
            {template.name}
          </span>
        )}
        <span className="flex min-w-0 items-center gap-2 text-[12.5px] text-muted-foreground">
          <span className="truncate">
            {template.description || "No description"}
          </span>
          {space ? (
            <>
              <MetaDot />
              <span className="shrink-0">Made in {space.name}</span>
            </>
          ) : null}
        </span>
      </div>
      <div className="relative z-10 flex shrink-0 items-center gap-1">
        <UseTemplateButton template={template} />
        <TemplateMenuButton template={template} isOwn={isOwn} />
      </div>
    </li>
  );
}

interface TemplateRowProps {
  template: Template;
  isOwn?: boolean;
  /** Where the template was made. */
  space?: Space;
}
