"use client";

import { DocRows, docsSectionClassName, filterDocs } from "../doc-collection";
import { DocsCanvasHeader } from "../docs-header";
import { useDocs } from "../docs-provider";
import { isTreeDoc } from "../tree-doc";

/** Docs across Spaces by last update; database docs are left out. */
export default function KnowledgeRecentPage() {
  const {
    state: { docs, search },
  } = useDocs();

  return (
    <section className={docsSectionClassName()}>
      <DocsCanvasHeader
        crumbs={[
          { label: "Knowledge", href: "/knowledge" },
          { label: "Recent" },
        ]}
        showNew={false}
      />
      <DocRows
        docs={filterDocs(docs.filter(isTreeDoc), search)}
        emptyLabel={
          search.trim() ? "Nothing matches this search." : "No docs yet."
        }
      />
    </section>
  );
}
