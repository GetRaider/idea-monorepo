"use client";

import { createContext, use, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { DocType } from "@repo/api/todex";
import type { DocFolder, DocSummary, Space } from "@repo/api/todex";

import { toast } from "@lib/toast";
import { todexClient } from "@lib/todex-client";

import type { Template } from "./templates/use-templates";
import { useKnowledgeView, type KnowledgeView } from "./knowledge-tree-prefs";

const DocsContext = createContext<DocsContextValue | null>(null);

export function DocsProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { view, setView } = useKnowledgeView();
  const docsQuery = useQuery({
    queryKey: ["docs"],
    queryFn: () => todexClient.docs.list(),
    placeholderData: keepPreviousData,
  });
  const spacesQuery = useQuery({
    queryKey: ["boards"],
    queryFn: () => todexClient.spaces.list(),
    placeholderData: keepPreviousData,
  });
  const foldersQuery = useQuery({
    queryKey: ["doc-folders"],
    queryFn: () => todexClient.docFolders.list(),
    placeholderData: keepPreviousData,
  });

  const createDoc = useMutation({
    mutationFn: ({ spaceId, folderId = null, template }: NewDoc) =>
      todexClient.docs.create({
        type: DocType.COMMON,
        title: template?.name ?? "Untitled",
        spaceId,
        folderId,
        ...(template ? { body: { content: template.content } } : {}),
      }),
    onSuccess: async (doc) => {
      await queryClient.invalidateQueries({ queryKey: ["docs"] });
      router.push(`/knowledge/${doc.id}`);
    },
    onError: () => toast.error("Could not create the doc"),
  });

  const createFolder = useMutation({
    mutationFn: (input: {
      name: string;
      spaceId: string;
      parentId: string | null;
    }) => todexClient.docFolders.create(input),
    onSuccess: async (folder) => {
      queryClient.setQueryData<DocFolder[]>(["doc-folders"], (current) =>
        current ? [...current, folder] : [folder],
      );
      await queryClient.invalidateQueries({ queryKey: ["doc-folders"] });
    },
    onError: () => toast.error("Could not create the folder"),
  });
  const deleteFolder = useMutation({
    mutationFn: (folderId: string) => todexClient.docFolders.remove(folderId),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["doc-folders"] }),
        queryClient.invalidateQueries({ queryKey: ["docs"] }),
      ]);
    },
    onError: () => toast.error("Could not delete the folder"),
  });
  const changeTree = useMutation({
    mutationFn: async (change: TreeChange) => {
      if (change.kind === "folder") {
        await todexClient.docFolders.update(change.id, change.body);
      } else if (change.body === null) {
        await todexClient.docs.remove(change.id);
      } else {
        await todexClient.docs.update(change.id, change.body);
      }
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["doc-folders"] }),
        queryClient.invalidateQueries({ queryKey: ["docs"] }),
      ]);
    },
    onError: () => toast.error("Could not update Knowledge"),
  });
  const value: DocsContextValue = {
    state: {
      docs: docsQuery.data ?? [],
      spaces: spacesQuery.data ?? [],
      folders: foldersQuery.data ?? [],
      view,
      isLoading:
        docsQuery.isLoading || spacesQuery.isLoading || foldersQuery.isLoading,
      isError:
        docsQuery.isLoadingError ||
        spacesQuery.isLoadingError ||
        foldersQuery.isLoadingError,
      creatingDoc: createDoc.isPending,
      creatingFolder: createFolder.isPending,
    },
    actions: {
      setView,
      createDoc: async (newDoc) => {
        await createDoc.mutateAsync(newDoc);
      },
      createFolder: (name, spaceId, parentId = null) =>
        createFolder.mutateAsync({ name, spaceId, parentId }),
      deleteFolder: async (folderId) => {
        await deleteFolder.mutateAsync(folderId);
      },
      changeTree: async (change) => {
        await changeTree.mutateAsync(change);
      },
    },
  };

  return <DocsContext.Provider value={value}>{children}</DocsContext.Provider>;
}

export function useDocs() {
  const value = use(DocsContext);
  if (!value) throw new Error("useDocs must be used within DocsProvider");
  return value;
}

interface NewDoc {
  spaceId: string;
  folderId?: string | null;
  /** Gives the doc its title and content. */
  template?: Pick<Template, "name" | "content">;
}

interface DocsContextValue {
  state: {
    docs: DocSummary[];
    spaces: Space[];
    folders: DocFolder[];
    view: KnowledgeView;
    isLoading: boolean;
    isError: boolean;
    creatingDoc: boolean;
    creatingFolder: boolean;
  };
  actions: {
    setView: (view: KnowledgeView) => void;
    createDoc: (newDoc: NewDoc) => Promise<void>;
    createFolder: (
      name: string,
      spaceId: string,
      parentId?: string | null,
    ) => Promise<DocFolder>;
    deleteFolder: (folderId: string) => Promise<void>;
    changeTree: (change: TreeChange) => Promise<void>;
  };
}

/** Rename or move a folder or doc; a doc body of null deletes the doc. */
export type TreeChange =
  | {
      kind: "folder";
      id: string;
      body: { name?: string; parentId?: string | null; spaceId?: string };
    }
  | {
      kind: "doc";
      id: string;
      body: {
        title?: string;
        spaceId?: string;
        folderId?: string | null;
      } | null;
    };
