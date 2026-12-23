"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { DocType } from "@repo/api/todex";
import type {
  Doc,
  DocFolder,
  DocSummary,
  DocDatabase,
  ProseDoc,
} from "@repo/api/todex";
import { Button, ConfirmDialog, Spinner } from "@repo/ui";
import { toast } from "@lib/toast";
import { applyDocsQueryData } from "@lib/optimistic-cache";
import { todexClient } from "@lib/todex-client";
import { usePageCrumbs } from "@/components/shell";

import { docsSectionClassName } from "./doc-collection";
import { DocsBreadcrumb, type DocsCrumb } from "./docs-header";
import { folderPath } from "./knowledge-tree";
import { useDocs } from "./docs-provider";
import {
  UNTITLED,
  singleLineTitle,
  titleForEditing,
  titleForSaving,
} from "./doc-title";
import { KnowledgeContentEditor } from "./knowledge-content-editor";
import {
  DatabaseDocProperties,
  useDocDatabase,
} from "./database-doc-properties";
import { DocResearchProperty } from "./doc-research";

export function DocEditor({ docId }: { docId: string }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const {
    state: { folders, docs },
  } = useDocs();
  const docQuery = useQuery({
    queryKey: ["docs", docId],
    queryFn: () => todexClient.docs.get(docId),
  });
  const [draft, setDraft] = useState<DocDraft | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const skipSaveRef = useRef(true);
  const loadedDocIdRef = useRef<string | null>(null);
  const saveDraftRef = useRef<(next: DocDraft) => void>(() => undefined);
  const saveQueueRef = useRef<Promise<unknown>>(Promise.resolve());
  const titleRef = useRef<HTMLTextAreaElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const doc = docQuery.data;
  const databaseId = doc?.databaseId ?? null;
  const database = useDocDatabase(databaseId);
  usePageCrumbs(
    doc ? crumbsForDoc(doc, folders, docs, database.data ?? null) : null,
    { kind: "doc", id: docId },
  );

  // Grow the title with its content so long titles wrap instead of scrolling.
  useLayoutEffect(() => {
    const title = titleRef.current;
    if (!title) return;
    title.style.height = "auto";
    title.style.height = `${title.scrollHeight}px`;
  }, [draft?.title]);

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

  return (
    <section className={docsSectionClassName()}>
      <div className="mb-6 flex items-center justify-between gap-4">
        <DocsBreadcrumb
          className="min-w-0"
          crumbs={crumbsForDoc(doc, folders, docs, database.data ?? null)}
        />
        <div className="flex items-center gap-3">
          {save.isPending ? (
            <span className="text-xs text-muted-foreground" role="status">
              Saving…
            </span>
          ) : null}
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setConfirmDelete(true)}
          >
            Delete
          </Button>
        </div>
      </div>
      <div className="mx-auto w-full max-w-[820px] pb-20 pt-8">
        <textarea
          ref={titleRef}
          aria-label="Title"
          value={draft.title}
          placeholder={UNTITLED}
          rows={1}
          className="mb-4 w-full resize-none overflow-hidden bg-transparent text-4xl font-bold leading-tight tracking-tight text-foreground outline-none placeholder:text-muted-foreground"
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
        <DocResearchProperty docId={doc.id} research={doc.research} />
        {doc.databaseId ? (
          <DatabaseDocProperties docId={doc.id} databaseId={doc.databaseId} />
        ) : null}
        <div ref={bodyRef}>
          <KnowledgeContentEditor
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
  folders: DocFolder[],
  docs: DocSummary[],
  database: DocDatabase | null,
): DocsCrumb[] {
  const crumbs: DocsCrumb[] = [{ label: "Knowledge", href: "/knowledge" }];
  if (doc.databaseId) {
    const host = database
      ? docs.find((item) => item.id === database.hostDocId)
      : undefined;
    if (host) crumbs.push({ label: host.title, href: `/knowledge/${host.id}` });
    if (database) crumbs.push({ label: database.name });
    crumbs.push({ label: doc.title });
    return crumbs;
  }
  if (doc.folderId) {
    for (const folder of folderPath(folders, doc.folderId)) {
      crumbs.push({
        label: folder.name,
        href: `/knowledge/folder/${folder.id}`,
      });
    }
  }
  crumbs.push({ label: doc.docKey });
  return crumbs;
}

interface DocDraft {
  title: string;
  content: ProseDoc;
}
