import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BUILT_IN_TEMPLATES,
  type DocTemplate,
  type ProseDoc,
} from "@repo/api/todex";

import { toast } from "@lib/toast";
import { todexClient } from "@lib/todex-client";
import { workspaceQueryOptions } from "@lib/workspace-query";

export const TEMPLATES_QUERY_KEY = ["doc-templates"];

/** The built-in templates the workspace kept, then its own by name. */
export function useTemplates(): Template[] {
  const { data } = useOwnTemplates();
  const { builtInTemplates } = useBuiltInTemplates();
  return useMemo(
    () => [...builtInTemplates, ...(data ?? [])],
    [builtInTemplates, data],
  );
}

/** Built-in templates are code, so editing or deleting one hides it for the workspace. */
export function useBuiltInTemplates() {
  const queryClient = useQueryClient();
  const { data } = useQuery(workspaceQueryOptions);
  const hiddenTemplates = data?.workspace.hiddenTemplates ?? NONE_HIDDEN;
  const save = useMutation({
    mutationFn: (templateIds: string[]) =>
      todexClient.workspaces.update({ hiddenTemplates: templateIds }),
    onSuccess: (workspace) => {
      queryClient.setQueryData(
        workspaceQueryOptions.queryKey,
        (current) => current && { ...current, workspace },
      );
    },
    onError: () => toast.error("Could not change the built-in templates"),
  });
  const builtInTemplates = useMemo(
    () => BUILT_IN_TEMPLATES.filter(({ id }) => !hiddenTemplates.includes(id)),
    [hiddenTemplates],
  );

  return {
    builtInTemplates,
    hiddenCount: BUILT_IN_TEMPLATES.length - builtInTemplates.length,
    isSaving: save.isPending || !data,
    hide: (templateId: string) =>
      save.mutateAsync([...new Set([...hiddenTemplates, templateId])]),
    restoreAll: () => save.mutate([]),
  };
}

export function useOwnTemplates() {
  return useQuery({
    queryKey: TEMPLATES_QUERY_KEY,
    queryFn: () => todexClient.docTemplates.list(),
    staleTime: 60_000,
  });
}

export function useCreateTemplate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (template: NewTemplate) =>
      todexClient.docTemplates.create(template),
    onSuccess: (created) => {
      queryClient.setQueryData<DocTemplate[]>(TEMPLATES_QUERY_KEY, (current) =>
        current ? [...current, created] : current,
      );
      void queryClient.invalidateQueries({ queryKey: TEMPLATES_QUERY_KEY });
    },
    onError: () => toast.error("Could not save the template"),
  });
}

const NONE_HIDDEN: string[] = [];

export interface Template {
  id: string;
  name: string;
  description: string;
  content: ProseDoc;
}

interface NewTemplate {
  name: string;
  description?: string;
  content?: ProseDoc;
  spaceId?: string;
}
