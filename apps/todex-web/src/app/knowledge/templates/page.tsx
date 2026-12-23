"use client";

import { PageHeader } from "@/components/shell";

import { docsSectionClassName } from "../doc-collection";
import { KnowledgeTabs } from "../knowledge-tabs";

export default function TemplatesPage() {
  return (
    <section className={docsSectionClassName()}>
      <PageHeader title="Knowledge">
        <KnowledgeTabs />
      </PageHeader>
      <p className="text-sm text-muted-foreground">
        Document templates are not available yet.
      </p>
    </section>
  );
}
