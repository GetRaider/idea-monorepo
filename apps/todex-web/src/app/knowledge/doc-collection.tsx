"use client";

import Link from "next/link";
import { Link2 } from "lucide-react";
import type { DocSummary } from "@repo/api/todex";
import { cn } from "@repo/ui";

import { useDocs } from "./docs-provider";
import { OpenMenu, pageCanvasClassName } from "@/components/shell";

export function DocRows({
  docs,
  emptyLabel,
}: {
  docs: DocSummary[];
  emptyLabel: string;
}) {
  const {
    state: { folders },
  } = useDocs();
  const folderNameById = new Map(
    folders.map((folder) => [folder.id, folder.name]),
  );

  if (docs.length === 0) {
    return (
      <p className="px-2 py-2 text-sm text-muted-foreground">{emptyLabel}</p>
    );
  }

  return (
    <div role="table" aria-label="Docs" className="flex flex-col">
      <div className="mb-2 grid grid-cols-[minmax(0,1fr)_10rem_7rem] gap-3 border-b border-border px-2 pb-3 text-xs font-medium text-muted-foreground">
        <span>Name</span>
        <span>Research</span>
        <span>Updated</span>
      </div>
      <ul className="flex flex-col">
        {docs.map((doc) => {
          const folderName = doc.folderId
            ? folderNameById.get(doc.folderId)
            : null;
          return (
            <li
              key={doc.id}
              className="grid grid-cols-[minmax(0,1fr)_10rem_7rem] items-center gap-3 rounded-md px-2 text-sm hover:bg-surface"
            >
              <OpenMenu
                target={{
                  href: `/knowledge/${doc.id}`,
                  label: doc.title,
                  spaceColor: null,
                }}
              >
                <Link
                  href={`/knowledge/${doc.id}`}
                  className="flex min-w-0 items-center gap-3 py-2"
                >
                  <span className="font-mono text-xs text-muted-foreground">
                    {doc.docKey}
                  </span>
                  <span className="min-w-0 flex-1 truncate">{doc.title}</span>
                  {folderName ? (
                    <span className="max-w-40 truncate text-xs text-muted-foreground">
                      {folderName}
                    </span>
                  ) : null}
                </Link>
              </OpenMenu>
              <DocResearchLink research={doc.research} />
              <span className="text-xs text-muted-foreground">
                {formatUpdated(doc.updatedAt)}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function DocResearchLink({ research }: { research: DocSummary["research"] }) {
  if (!research) return <span />;
  return (
    <a
      href={research.url}
      target="_blank"
      rel="noreferrer"
      title={research.url}
      className="flex min-w-0 items-center gap-1.5 text-xs text-foreground hover:underline"
    >
      <Link2 className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
      <span className="truncate">{research.name}</span>
    </a>
  );
}

function formatUpdated(iso: string) {
  const date = new Date(iso);
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    ...(sameYear ? {} : { year: "numeric" }),
  });
}

export function filterDocs(docs: DocSummary[], search: string) {
  const query = search.trim().toLowerCase();
  const matched = query
    ? docs.filter(
        (doc) =>
          doc.title.toLowerCase().includes(query) ||
          doc.docKey.toLowerCase().includes(query),
      )
    : docs;
  return [...matched].sort((left, right) =>
    right.updatedAt.localeCompare(left.updatedAt),
  );
}

export function docsSectionClassName() {
  return cn(
    "flex min-h-0 min-w-0 flex-1 flex-col overflow-auto",
    pageCanvasClassName,
  );
}
