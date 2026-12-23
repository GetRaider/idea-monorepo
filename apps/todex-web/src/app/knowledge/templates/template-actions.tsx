"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { DocTemplate } from "@repo/api/todex";
import {
  Button,
  ConfirmDialog,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@repo/ui";

import { EllipsisIcon } from "@components/icons";
import { toast } from "@lib/toast";
import { todexClient } from "@lib/todex-client";

import { CreateKnowledgeItemDialog } from "../docs-header";
import { useDocs } from "../docs-provider";
import {
  TEMPLATES_QUERY_KEY,
  useCreateTemplate,
  type Template,
} from "./use-templates";

/** Opens a new doc made from the template in the Space that is picked. */
export function UseTemplateButton({ template }: { template: Template }) {
  const {
    state: { spaces },
    actions: { createDoc },
  } = useDocs();
  const [isPicking, setIsPicking] = useState(false);

  return (
    <>
      <Button
        size="sm"
        variant="outline"
        className="h-7 px-2.5 text-xs"
        aria-label={`Use ${template.name}`}
        onClick={() => setIsPicking(true)}
      >
        Use
      </Button>
      {isPicking ? (
        <CreateKnowledgeItemDialog
          kind="doc"
          title={`New doc from "${template.name}"`}
          spaces={spaces}
          spaceId={null}
          onClose={() => setIsPicking(false)}
          onCreateDoc={(spaceId) => void createDoc({ spaceId, template })}
        />
      ) : null}
    </>
  );
}

/** Duplicate for every template, Delete for the workspace's own. */
export function TemplateMenuButton({
  template,
  isOwn,
  onDelete,
}: TemplateMenuButtonProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const create = useCreateTemplate();
  const [isDeleting, setIsDeleting] = useState(false);
  const remove = useMutation({
    mutationFn: () => todexClient.docTemplates.remove(template.id),
    onMutate: onDelete,
    onSuccess: () => {
      queryClient.setQueryData<DocTemplate[]>(TEMPLATES_QUERY_KEY, (current) =>
        current?.filter((item) => item.id !== template.id),
      );
    },
    onError: () => toast.error("Could not delete the template"),
  });

  async function duplicate() {
    const copy = await create.mutateAsync({
      name: `${template.name} copy`.slice(0, 200),
      description: template.description,
      content: template.content,
    });
    router.push(templateHref(copy.id));
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            size="icon"
            variant="ghost"
            className="size-7 text-muted-foreground"
            aria-label={`Actions for ${template.name}`}
          >
            <EllipsisIcon size={16} />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem
            disabled={create.isPending}
            onSelect={() => void duplicate().catch(() => undefined)}
          >
            Duplicate
          </DropdownMenuItem>
          {isOwn ? (
            <DropdownMenuItem onSelect={() => setIsDeleting(true)}>
              Delete template
            </DropdownMenuItem>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>
      {isDeleting ? (
        <ConfirmDialog
          title="Delete template"
          description={`Delete "${template.name}"? Docs made from it stay.`}
          confirmLabel="Delete"
          onClose={() => setIsDeleting(false)}
          onConfirm={async () => {
            await remove.mutateAsync();
          }}
        />
      ) : null}
    </>
  );
}

export function templateHref(templateId: string) {
  return `/knowledge/templates/${templateId}`;
}

interface TemplateMenuButtonProps {
  template: Template;
  isOwn: boolean;
  /** Runs before the template is deleted. */
  onDelete?: () => void;
}
