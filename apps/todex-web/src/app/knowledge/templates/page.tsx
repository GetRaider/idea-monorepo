"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { BUILT_IN_TEMPLATES } from "@repo/api/todex";
import type { Space } from "@repo/api/todex";

import { PageHeader } from "@/components/shell";
import { PlusIcon, TemplateIcon } from "@components/icons";

import { MetaDot } from "../../planning/goals/goal.ui";
import {
  TaskCard,
  TaskLineNote,
  TaskTextButton,
} from "../../planning/task-section.ui";
import { docsSectionClassName } from "../doc-collection";
import { useDocs } from "../docs-provider";
import { KnowledgeTabs } from "../knowledge-tabs";
import {
  TemplateMenuButton,
  UseTemplateButton,
  templateHref,
} from "./template-actions";
import {
  useCreateTemplate,
  useOwnTemplates,
  type Template,
} from "./use-templates";

export default function TemplatesPage() {
  const router = useRouter();
  const {
    state: { spaces },
  } = useDocs();
  const ownQuery = useOwnTemplates();
  const create = useCreateTemplate();
  const ownTemplates = ownQuery.data ?? [];

  return (
    <section className={docsSectionClassName()}>
      <PageHeader title="Knowledge">
        <KnowledgeTabs />
      </PageHeader>
      <TaskCard
        title="Document templates"
        header={
          <>
            <span className="ml-2 text-[13px] tabular-nums text-[#6f6f76]">
              {BUILT_IN_TEMPLATES.length + ownTemplates.length}
            </span>
            <TaskTextButton
              className="ml-auto"
              disabled={create.isPending}
              onClick={() =>
                create.mutate(
                  { name: "Untitled" },
                  {
                    onSuccess: (template) =>
                      router.push(templateHref(template.id)),
                  },
                )
              }
            >
              <PlusIcon size={12} />
              New template
            </TaskTextButton>
          </>
        }
      >
        <ul className="divide-y divide-[#222226]">
          {BUILT_IN_TEMPLATES.map((template) => (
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
        ) : null}
      </TaskCard>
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
