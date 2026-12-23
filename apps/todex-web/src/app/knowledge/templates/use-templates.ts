import { BUILT_IN_TEMPLATES, type ProseDoc } from "@repo/api/todex";

export function useTemplates(): Template[] {
  return BUILT_IN_TEMPLATES;
}

export interface Template {
  id: string;
  name: string;
  description: string;
  content: ProseDoc;
}
