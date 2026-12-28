"use client";

import { use } from "react";
import { Spinner } from "@repo/ui";

import { docsSectionClassName } from "../../doc-collection";
import { TemplateEditor } from "../template-editor";
import { useOwnTemplates } from "../use-templates";

export default function TemplatePage({
  params,
}: {
  params: Promise<{ templateId: string }>;
}) {
  const { templateId } = use(params);
  const { data, isPending } = useOwnTemplates();
  const template = data?.find((item) => item.id === templateId);

  return (
    <section className={docsSectionClassName()}>
      {template ? (
        <TemplateEditor key={template.id} template={template} />
      ) : isPending ? (
        <Spinner delay={150} className="flex-1" />
      ) : (
        <p className="text-sm text-muted-foreground">
          This template is unavailable.
        </p>
      )}
    </section>
  );
}
