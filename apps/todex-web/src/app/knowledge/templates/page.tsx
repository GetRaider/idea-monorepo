"use client";

import { docsSectionClassName } from "../doc-collection";
import { DocsCanvasHeader } from "../docs-header";
import { KnowledgeTabs } from "../knowledge-tabs";

export default function TemplatesPage() {
  return (
    <section className={docsSectionClassName()}>
      <DocsCanvasHeader
        crumbs={[
          { label: "Knowledge", href: "/knowledge" },
          { label: "Templates" },
        ]}
        showNew={false}
        title="Knowledge"
      >
        <KnowledgeTabs />
      </DocsCanvasHeader>
      <p className="text-sm text-muted-foreground">
        Document templates are not available yet.
      </p>
    </section>
  );
}
