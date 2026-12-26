"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { DocTemplate } from "@repo/api/todex";
import { DropdownMenu, DropdownMenuTrigger } from "@repo/ui";

import {
  Button,
  ConfirmDialog,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@components/ui";
import { CopyIcon, EditIcon, EllipsisIcon, TrashIcon } from "@components/icons";
import { toast } from "@lib/toast";
import { todexClient } from "@lib/todex-client";

import { CreateKnowledgeItemDialog } from "../docs-header";
import { useDocs } from "../docs-provider";
import {
  TEMPLATES_QUERY_KEY,
  useBuiltInTemplates,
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
        variant="secondary"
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

/** Edit, duplicate and delete. A built-in template is edited as the workspace's own copy. */
export function TemplateMenuButton({
  template,
  isOwn,
  isEditorOpen = false,
  onDelete,
}: TemplateMenuButtonProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const create = useCreateTemplate();
  const { hide, isSaving } = useBuiltInTemplates();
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

  async function copyAs(name: string) {
    const copy = await create.mutateAsync({
      name,
      description: template.description,
      content: template.content,
    });
    if (!isOwn && name === template.name) await hide(template.id);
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
          {isEditorOpen ? null : (
            <DropdownMenuItem
              disabled={create.isPending || (!isOwn && isSaving)}
              onSelect={() => {
                if (isOwn) router.push(templateHref(template.id));
                else void copyAs(template.name).catch(() => undefined);
              }}
            >
              <EditIcon size={15} />
              Edit
            </DropdownMenuItem>
          )}
          <DropdownMenuItem
            disabled={create.isPending}
            onSelect={() =>
              void copyAs(`${template.name} copy`.slice(0, 200)).catch(
                () => undefined,
              )
            }
          >
            <CopyIcon size={15} />
            Duplicate
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            danger
            disabled={!isOwn && isSaving}
            onSelect={() => setIsDeleting(true)}
          >
            <TrashIcon size={15} />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {isDeleting ? (
        <ConfirmDialog
          title="Delete template"
          description={
            isOwn
              ? `Delete "${template.name}"? Docs made from it stay.`
              : `Delete "${template.name}"? Docs made from it stay, and you can restore built-in templates later.`
          }
          confirmLabel="Delete"
          onClose={() => setIsDeleting(false)}
          onConfirm={async () => {
            if (isOwn) await remove.mutateAsync();
            else await hide(template.id);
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
  /** The menu stands in the editor itself. */
  isEditorOpen?: boolean;
  /** Runs before the template is deleted. */
  onDelete?: () => void;
}
