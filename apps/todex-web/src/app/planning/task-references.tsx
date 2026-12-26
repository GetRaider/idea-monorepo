"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { DocType } from "@repo/api/todex";
import type {
  CreateTaskReferenceBody,
  Task,
  TaskReference,
} from "@repo/api/todex";
import { Popover, PopoverTrigger } from "@repo/ui";

import { Button, PopoverContent } from "@components/ui";
import {
  ExternalLinkIcon,
  FileTextIcon,
  LinkIcon,
  MessageSquareIcon,
  PlusSquareIcon,
} from "@components/icons";
import { toast } from "@lib/toast";
import { todexClient } from "@lib/todex-client";

import { SearchPicker } from "./search-picker";
import { TaskLine, TaskLineNote, TaskTextButton } from "./task-section.ui";
import { useSpaceDocs } from "./use-space-docs";

export function TaskReferences({ taskId }: { taskId: string }) {
  const router = useRouter();
  const { references, isError, removeReference } = useTaskReferences(taskId);

  if (isError) return <TaskLineNote>Could not load references</TaskLineNote>;
  if (references?.length === 0)
    return <TaskLineNote>No references</TaskLineNote>;
  return references?.map((reference) => (
    <TaskLine
      key={reference.id}
      lead={<ReferenceIcon kind={reference.kind} />}
      title={reference.title}
      detail={reference.url ? <ExternalLinkIcon size={13} /> : undefined}
      href={reference.url ?? undefined}
      onOpen={
        reference.docId
          ? () => router.push(`/knowledge/${reference.docId}`)
          : undefined
      }
      removeLabel={`Remove "${reference.title}"`}
      onRemove={() => removeReference.mutate(reference.id)}
    />
  ));
}

export function TaskReferenceActions({ task }: { task: Task }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { references, addReference } = useTaskReferences(task.id);
  const { docs } = useSpaceDocs(task.spaceId);
  const linkedDocIds = new Set(references?.map((item) => item.docId));
  const createDoc = useMutation({
    mutationFn: async () => {
      const doc = await todexClient.docs.create({
        type: DocType.COMMON,
        title: `Notes — ${task.taskKey} ${task.summary}`.slice(0, 200),
        spaceId: task.spaceId,
        folderId: null,
      });
      await todexClient.tasks.references.create(task.id, {
        kind: "doc",
        docId: doc.id,
      });
      return doc;
    },
    onSuccess: (doc) =>
      toast.success("Doc created and linked", {
        action: {
          label: "Open",
          onClick: () => router.push(`/knowledge/${doc.id}`),
        },
      }),
    onError: () => toast.error("Could not create the doc"),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["docs"] });
      void queryClient.invalidateQueries({
        queryKey: ["task-references", task.id],
      });
    },
  });

  return (
    <>
      <UrlReferenceForm onAdd={(body) => addReference.mutate(body)} />
      <SearchPicker
        trigger={
          <TaskTextButton>
            <LinkIcon size={12} />
            Link doc
          </TaskTextButton>
        }
        hint="Link a doc of this Space"
        placeholder="Search docs…"
        emptyLabel="No more docs in this Space"
        items={(docs ?? [])
          .filter((doc) => !linkedDocIds.has(doc.id))
          .map((doc) => ({
            id: doc.id,
            label: doc.title || "Untitled",
            mark: <FileTextIcon size={14} className="text-muted-foreground" />,
          }))}
        onSelect={(docId) => addReference.mutate({ kind: "doc", docId })}
      />
      <TaskTextButton
        disabled={createDoc.isPending}
        onClick={() => createDoc.mutate()}
      >
        <FileTextIcon size={12} />
        New doc
      </TaskTextButton>
    </>
  );
}

export function useTaskReferences(taskId: string) {
  const queryClient = useQueryClient();
  const queryKey = ["task-references", taskId];
  const query = useQuery({
    queryKey,
    queryFn: () => todexClient.tasks.references.list(taskId),
  });
  const addReference = useMutation({
    mutationFn: (body: CreateTaskReferenceBody) =>
      todexClient.tasks.references.create(taskId, body),
    onError: () => toast.error("Could not add the reference"),
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  });
  const removeReference = useMutation({
    mutationFn: (referenceId: string) =>
      todexClient.tasks.references.remove(taskId, referenceId),
    onError: () => toast.error("Could not remove the reference"),
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  });
  return {
    references: query.data,
    isError: query.isError,
    addReference,
    removeReference,
  };
}

function UrlReferenceForm({
  onAdd,
}: {
  onAdd: (body: CreateTaskReferenceBody) => void;
}) {
  const [open, setOpen] = useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <TaskTextButton>
          <PlusSquareIcon size={13} />
          Add link
        </TaskTextButton>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80" bodyClassName="p-3">
        <form
          className="flex flex-col gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            const values = new FormData(event.currentTarget);
            const title = String(values.get("title")).trim();
            onAdd({
              kind: "url",
              url: String(values.get("url")).trim(),
              ...(title ? { title } : {}),
            });
            setOpen(false);
          }}
        >
          <input
            autoFocus
            required
            type="url"
            name="url"
            aria-label="Reference URL"
            placeholder="https://"
            className={INPUT}
          />
          <input
            name="title"
            maxLength={200}
            aria-label="Reference name"
            placeholder="Name (optional)"
            className={INPUT}
          />
          <Button type="submit" size="sm">
            Add
          </Button>
        </form>
      </PopoverContent>
    </Popover>
  );
}

function ReferenceIcon({ kind }: { kind: TaskReference["kind"] }) {
  if (kind === "conversation") return <MessageSquareIcon size={15} />;
  if (kind === "doc") return <FileTextIcon size={15} />;
  return <LinkIcon size={15} />;
}

const INPUT =
  "h-8 rounded-lg border border-[#2a2a2f] bg-[#0b0b0d] px-2.5 text-[13px] outline-none placeholder:text-[#5b5b62]";
