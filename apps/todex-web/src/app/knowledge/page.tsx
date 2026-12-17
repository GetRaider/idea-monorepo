"use client";

import { useState } from "react";
import Link from "next/link";
import type { Space } from "@repo/api/todex";
import { PlusIcon } from "lucide-react";

import { SpaceSwatch } from "@components/space-swatch";

import { DocRows, docsSectionClassName, filterDocs } from "./doc-collection";
import { DocsCanvasHeader } from "./docs-header";
import { useDocs } from "./docs-provider";
import { KnowledgeTabs } from "./knowledge-tabs";
import { NewSpaceDialog } from "./new-space-dialog";
import { isTreeDoc } from "./tree-doc";

/** Knowledge home: every Space as a card, then the latest docs. */
export default function DocsPage() {
  const {
    state: { spaces, docs, search },
  } = useDocs();
  const [creatingSpace, setCreatingSpace] = useState(false);
  const treeDocs = docs.filter(isTreeDoc);
  const counts = new Map<string, number>();
  for (const doc of treeDocs) {
    counts.set(doc.spaceId, (counts.get(doc.spaceId) ?? 0) + 1);
  }
  const recent = filterDocs(treeDocs, search).slice(0, RECENT_LIMIT);

  return (
    <section className={docsSectionClassName()}>
      <DocsCanvasHeader crumbs={[{ label: "Knowledge" }]} title="Knowledge">
        <KnowledgeTabs />
      </DocsCanvasHeader>
      <div className="flex w-full flex-col gap-8">
        <section>
          <h2 className="mb-3 text-lg font-semibold tracking-tight">Spaces</h2>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] gap-2">
            {orderSpaces(spaces).map((space) => (
              <Link
                key={space.id}
                href={`/knowledge/space/${space.id}`}
                className="flex min-w-0 flex-col gap-1 rounded-lg border border-border px-3 py-3 hover:bg-surface"
              >
                <span className="flex min-w-0 items-center gap-2 text-sm font-medium">
                  <SpaceSwatch color={space.color} />
                  <span className="truncate">{space.name}</span>
                </span>
                <span className="text-sm tabular-nums text-muted-foreground">
                  {counts.get(space.id) ?? 0} docs
                </span>
              </Link>
            ))}
            <button
              type="button"
              onClick={() => setCreatingSpace(true)}
              className="flex min-h-16 items-center justify-center gap-2 rounded-lg border border-dashed border-border px-3 py-3 text-sm text-muted-foreground hover:bg-surface hover:text-foreground"
            >
              <PlusIcon className="size-4" aria-hidden />
              New Space
            </button>
          </div>
        </section>
        <section>
          <h2 className="mb-2 text-sm font-medium text-muted-foreground">
            Recent
          </h2>
          <DocRows
            docs={recent}
            emptyLabel={
              search.trim() ? "Nothing matches this search." : "No docs yet."
            }
          />
        </section>
      </div>
      {creatingSpace ? (
        <NewSpaceDialog
          onClose={() => setCreatingSpace(false)}
          onCreated={() => undefined}
        />
      ) : null}
    </section>
  );
}

const RECENT_LIMIT = 8;

/** Inbox first, then Spaces A–Z. */
function orderSpaces(spaces: Space[]) {
  return [...spaces].sort((left, right) => {
    if (left.isInbox !== right.isInbox) return left.isInbox ? -1 : 1;
    return left.name.localeCompare(right.name);
  });
}
