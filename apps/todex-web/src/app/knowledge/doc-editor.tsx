"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { DocType } from "@repo/api/todex";
import type {
  Doc,
  DocFolder,
  DocSummary,
  DocDatabase,
  ProseDoc,
  Space,
} from "@repo/api/todex";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  Spinner,
  SpinnerRing,
} from "@repo/ui";

import {
  Button,
  ConfirmDialog,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@components/ui";
import { EllipsisIcon, FolderIcon, TemplateIcon } from "@components/icons";
import { toast } from "@lib/toast";
import { applyDocsQueryData } from "@lib/optimistic-cache";
import { todexClient } from "@lib/todex-client";
import { spaceCrumb, usePageCrumbs, type Crumb } from "@/components/shell";
import { tasksUrlHelper } from "@/helpers/tasks-url.helper";

import { SpaceTile } from "../planning/space-tile";
import { MetaDot } from "../planning/goals/goal.ui";
import { GrowingTextarea } from "../planning/growing-textarea";
import { docsSectionClassName } from "./doc-collection";
import { DocSide } from "./doc-side";
import { ResearchLink, formatUpdated } from "./knowledge.ui";
import { folderPath } from "./knowledge-tree";
import { useDocs } from "./docs-provider";
import {
  UNTITLED,
  singleLineTitle,
  titleForEditing,
  titleForSaving,
} from "./doc-title";
import { KnowledgeContentEditor } from "./knowledge-content-editor";
import { TemplateMenu, type TemplateTarget } from "./templates/template-menu";
import { useCreateTemplate } from "./templates/use-templates";
import {
  DatabaseDocProperties,
  useDocDatabase,
} from "./database-doc-properties";

export function DocEditor({ docId }: { docId: string }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const {
    state: { folders, docs, spaces },
  } = useDocs();
  const docQuery = useQuery({
    queryKey: ["docs", docId],
    queryFn: () => todexClient.docs.get(docId),
  });
  const [draft, setDraft] = useState<DocDraft | null>(null);
  const saveAsTemplate = useCreateTemplate();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const skipSaveRef = useRef(true);
  const loadedDocIdRef = useRef<string | null>(null);
  const saveDraftRef = useRef<(next: DocDraft) => void>(() => undefined);
  const saveQueueRef = useRef<Promise<unknown>>(Promise.resolve());
  const bodyRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<TemplateTarget>(null);
  const doc = docQuery.data;
  const databaseId = doc?.databaseId ?? null;
  const database = useDocDatabase(databaseId);
  const space = spaces.find((item) => item.id === doc?.spaceId);
  const docFolders = doc?.folderId ? folderPath(folders, doc.folderId) : [];
  usePageCrumbs(
    doc
      ? crumbsForDoc(doc, space, docFolders, docs, database.data ?? null)
      : null,
    { kind: "doc", id: docId },
  );

  useEffect(() => {
    if (doc?.type === DocType.GOAL) {
      router.replace(`/planning/goals/${doc.id}`);
    }
  }, [doc, router]);

  useEffect(() => {
    if (
      !doc ||
      doc.type !== DocType.COMMON ||
      doc.id !== docId ||
      loadedDocIdRef.current === doc.id
    ) {
      return;
    }
    loadedDocIdRef.current = doc.id;
    skipSaveRef.current = true;
    setDraft(draftFromDoc(doc));
  }, [doc, docId]);

  const save = useMutation({
    mutationFn: (next: DocDraft) =>
      todexClient.docs.update(docId, patchFromDraft(next)),
    onMutate: async (next) => {
      await queryClient.cancelQueries({ queryKey: ["docs"] });
      const previous = queryClient.getQueriesData({ queryKey: ["docs"] });
      queryClient.setQueriesData({ queryKey: ["docs"] }, (current) =>
        applyDocsQueryData(current, docId, {
          kind: "update",
          patch: patchFromDraft(next),
        }),
      );
      return { previous };
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(["docs", docId], updated);
    },
    onError: (_error, next, context) => {
      context?.previous.forEach(([queryKey, data]) => {
        queryClient.setQueryData(queryKey, data);
      });
      toast.error("Could not save the doc");
      const detail = context?.previous.find(
        ([queryKey]) => queryKey[1] === docId,
      )?.[1];
      if (!isCommonDoc(detail)) return;
      skipSaveRef.current = true;
      setDraft((current) =>
        current && sameDocDraft(current, next) ? draftFromDoc(detail) : current,
      );
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["docs"] });
      if (databaseId) {
        void queryClient.invalidateQueries({
          queryKey: ["knowledge-database", databaseId],
        });
      }
    },
  });
  // Serialize autosaves: a slower prior request must never overwrite a newer one.
  saveDraftRef.current = (next) => {
    saveQueueRef.current = saveQueueRef.current
      .catch(() => undefined)
      .then(() => save.mutateAsync(next));
  };

  useEffect(() => {
    if (!draft) return;
    if (skipSaveRef.current) {
      skipSaveRef.current = false;
      return;
    }
    const handle = setTimeout(() => {
      saveDraftRef.current(draft);
    }, 400);
    return () => clearTimeout(handle);
  }, [draft]);

  const remove = useMutation({
    mutationFn: () => todexClient.docs.remove(docId),
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ["docs"] });
      const previous = queryClient.getQueriesData({ queryKey: ["docs"] });
      queryClient.setQueriesData({ queryKey: ["docs"] }, (current) =>
        applyDocsQueryData(current, docId, { kind: "delete" }),
      );
      return { previous };
    },
    onSuccess: () => {
      const hostDocId = database.data?.hostDocId;
      if (databaseId) {
        void queryClient.invalidateQueries({
          queryKey: ["knowledge-database", databaseId],
        });
      }
      router.push(hostDocId ? `/knowledge/${hostDocId}` : "/knowledge");
    },
    onError: (_error, _input, context) => {
      context?.previous.forEach(([queryKey, data]) => {
        queryClient.setQueryData(queryKey, data);
      });
      toast.error("Could not delete the doc");
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["docs"] });
    },
  });

  if (docQuery.isError) {
    return (
      <section className={docsSectionClassName()}>
        <p className="text-sm text-muted-foreground">
          This doc is unavailable.
        </p>
      </section>
    );
  }

  if (docQuery.isLoading || !doc || doc.type === DocType.GOAL || !draft) {
    return (
      <section className={docsSectionClassName()}>
        <Spinner delay={150} className="flex-1" />
      </section>
    );
  }

  const folderNames = docFolders.map((folder) => folder.name);

  return (
    <section className={docsSectionClassName()}>
      <header className="flex shrink-0 items-start gap-4">
        <GrowingTextarea
          aria-label="Title"
          value={draft.title}
          placeholder={UNTITLED}
          className="flex-1 text-[26px] font-bold leading-[34px] tracking-[-0.022em]"
          onKeyDown={(event) => {
            // Titles are one line: Enter moves into the body like in Notion.
            if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
            event.preventDefault();
            bodyRef.current
              ?.querySelector<HTMLElement>(".ProseMirror")
              ?.focus();
          }}
          onChange={(event) => {
            const title = singleLineTitle(event.target.value);
            setDraft((current) => (current ? { ...current, title } : current));
          }}
        />
        <span className="flex h-[34px] shrink-0 items-center gap-2">
          {save.isPending ? (
            <SpinnerRing className="size-4 border-2" aria-label="Saving" />
          ) : null}
          <TemplateMenu
            label="Insert template"
            onPick={(template) => editorRef.current?.insertTemplate(template)}
          >
            <Button size="sm" variant="secondary">
              <TemplateIcon size={16} />
              Template
            </Button>
          </TemplateMenu>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                size="icon"
                variant="ghost"
                className="size-8 text-muted-foreground"
                aria-label="Doc actions"
              >
                <EllipsisIcon size={16} />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem
                disabled={saveAsTemplate.isPending}
                onSelect={() =>
                  saveAsTemplate.mutate(
                    {
                      name: titleForSaving(draft.title),
                      content: draft.content,
                      spaceId: doc.spaceId,
                    },
                    { onSuccess: () => toast.success("Template saved") },
                  )
                }
              >
                Save as template
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setConfirmDelete(true)}>
                Delete doc
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </span>
      </header>
      <DocMeta doc={doc} space={space} folderNames={folderNames} />
      <div className="grid items-start gap-x-14 gap-y-8 lg:grid-cols-[minmax(0,1fr)_260px]">
        <div className="min-w-0 max-w-[720px] pb-20">
          {doc.databaseId ? (
            <DatabaseDocProperties docId={doc.id} databaseId={doc.databaseId} />
          ) : null}
          <div ref={bodyRef}>
            <KnowledgeContentEditor
              ref={editorRef}
              docId={doc.id}
              canHoldDatabase={doc.databaseId === null}
              document={draft.content}
              onChange={(content) =>
                setDraft((current) =>
                  current ? { ...current, content } : current,
                )
              }
            />
          </div>
        </div>
        <DocSide doc={doc} space={space} folderNames={folderNames} />
      </div>
      {confirmDelete ? (
        <ConfirmDialog
          title="Delete doc"
          description={`Delete "${doc.title}"?`}
          confirmLabel="Delete"
          onClose={() => setConfirmDelete(false)}
          onConfirm={async () => {
            await remove.mutateAsync();
          }}
        />
      ) : null}
    </section>
  );
}

function DocMeta({ doc, space, folderNames }: DocMetaProps) {
  return (
    <div className="mb-6 mt-2 flex shrink-0 flex-wrap items-center gap-2 border-b border-white/[0.06] pb-5 text-[13px] text-muted-foreground">
      {space ? (
        <>
          <SpaceTile space={space} size={18} />
          <span>{space.name}</span>
          <MetaDot />
        </>
      ) : null}
      {folderNames.length > 0 ? (
        <>
          <FolderIcon size={14} />
          <span>{folderNames.join(" / ")}</span>
          <MetaDot />
        </>
      ) : null}
      {doc.research ? (
        <>
          <ResearchLink research={doc.research} />
          <MetaDot />
        </>
      ) : null}
      <span>Updated {formatUpdated(doc.updatedAt)}</span>
    </div>
  );
}

function draftFromDoc(
  doc: Extract<Doc, { type: typeof DocType.COMMON }>,
): DocDraft {
  return {
    title: titleForEditing(doc.title),
    content: doc.body.content,
  };
}

function sameDocDraft(left: DocDraft, right: DocDraft) {
  return (
    left.title === right.title &&
    JSON.stringify(left.content) === JSON.stringify(right.content)
  );
}

function isCommonDoc(
  value: unknown,
): value is Extract<Doc, { type: typeof DocType.COMMON }> {
  return (
    typeof value === "object" &&
    value !== null &&
    "type" in value &&
    value.type === DocType.COMMON &&
    "body" in value
  );
}

function patchFromDraft(draft: DocDraft) {
  return {
    title: titleForSaving(draft.title),
    body: { content: draft.content },
  };
}

function crumbsForDoc(
  doc: Doc,
  space: Space | undefined,
  docFolders: DocFolder[],
  docs: DocSummary[],
  database: DocDatabase | null,
): Crumb[] {
  const crumbs: Crumb[] = space
    ? [
        spaceCrumb(space),
        {
          label: "Knowledge",
          href: tasksUrlHelper.routing.buildSpaceTabUrl(space.id, "knowledge"),
        },
      ]
    : [{ label: "Knowledge", href: "/knowledge" }];
  if (doc.databaseId) {
    const host = docs.find((item) => item.id === database?.hostDocId);
    if (host) crumbs.push({ label: host.title, href: `/knowledge/${host.id}` });
    if (database) crumbs.push({ label: database.name });
  }
  for (const folder of docFolders) {
    crumbs.push({
      label: folder.name,
      href: `/knowledge/folder/${folder.id}`,
    });
  }
  return [...crumbs, { label: doc.title }];
}

interface DocMetaProps {
  doc: Doc;
  space?: Space;
  folderNames: string[];
}

interface DocDraft {
  title: string;
  content: ProseDoc;
}
