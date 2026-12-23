"use client";

import { useState } from "react";
import { Button } from "@repo/ui";

import { PageHeader } from "@/components/shell";
import { TemplateIcon } from "@components/icons";

import { TaskCard } from "../../planning/task-section.ui";
import { docsSectionClassName } from "../doc-collection";
import { CreateKnowledgeItemDialog } from "../docs-header";
import { useDocs } from "../docs-provider";
import { KnowledgeTabs } from "../knowledge-tabs";
import { useTemplates, type Template } from "./use-templates";

export default function TemplatesPage() {
  const {
    state: { spaces },
    actions: { createDoc },
  } = useDocs();
  const templates = useTemplates();
  const [used, setUsed] = useState<Template | null>(null);

  return (
    <section className={docsSectionClassName()}>
      <PageHeader title="Knowledge">
        <KnowledgeTabs />
      </PageHeader>
      <TaskCard
        title="Document templates"
        header={
          <span className="ml-2 text-[13px] tabular-nums text-[#6f6f76]">
            {templates.length}
          </span>
        }
      >
        <ul className="divide-y divide-[#222226]">
          {templates.map((template) => (
            <li
              key={template.id}
              className="flex min-h-[58px] items-center gap-3 px-4 py-2"
            >
              <TemplateIcon size={15} className="shrink-0" />
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="truncate text-[13.5px] font-medium leading-tight">
                  {template.name}
                </span>
                <span className="truncate text-[12.5px] text-muted-foreground">
                  {template.description}
                </span>
              </span>
              <Button
                size="sm"
                variant="outline"
                className="h-7 px-2.5 text-xs"
                aria-label={`Use ${template.name}`}
                onClick={() => setUsed(template)}
              >
                Use
              </Button>
            </li>
          ))}
        </ul>
      </TaskCard>
      {used ? (
        <CreateKnowledgeItemDialog
          kind="doc"
          title={`New doc from "${used.name}"`}
          spaces={spaces}
          spaceId={null}
          onClose={() => setUsed(null)}
          onCreateDoc={(spaceId) => void createDoc({ spaceId, template: used })}
        />
      ) : null}
    </section>
  );
}
