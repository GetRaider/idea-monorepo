"use client";

import { PageHeader } from "@/components/shell";

import { docsSectionClassName } from "./doc-collection";
import { KnowledgeActions } from "./docs-header";
import { KnowledgeDocs } from "./knowledge-docs";
import { KnowledgeTabs } from "./knowledge-tabs";

export default function DocsPage() {
  return (
    <section className={docsSectionClassName()}>
      <PageHeader title="Knowledge" actions={<KnowledgeActions />}>
        <KnowledgeTabs />
      </PageHeader>
      <KnowledgeDocs />
    </section>
  );
}
