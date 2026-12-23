import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BUILT_IN_TEMPLATES,
  type DocTemplate,
  type ProseDoc,
} from "@repo/api/todex";

import { toast } from "@lib/toast";
import { todexClient } from "@lib/todex-client";

export const TEMPLATES_QUERY_KEY = ["doc-templates"];

/** The built-in templates, then the workspace's own by name. */
export function useTemplates(): Template[] {
  const { data } = useOwnTemplates();
  return useMemo(() => [...BUILT_IN_TEMPLATES, ...(data ?? [])], [data]);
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
