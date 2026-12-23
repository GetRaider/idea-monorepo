"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import type { Doc, Space } from "@repo/api/todex";

import { OpenMenu } from "@/components/shell";
import { tasksUrlHelper } from "@/helpers/tasks-url.helper";
import { todexClient } from "@lib/todex-client";

import { SpaceTile } from "../planning/space-tile";
import { StatusGlyph } from "../planning/task-board.ui";
import { DocResearchValue } from "./doc-research";
import { formatUpdated } from "./knowledge.ui";
import { MoveDialog } from "./knowledge-tree-dialogs";

/** The tasks a doc is used in and where the doc is kept. */
export function DocSide({ doc, space, folderNames }: DocSideProps) {
  return (
    <aside className="flex min-w-0 flex-col gap-6 lg:sticky lg:top-0">
      <DocTasks docId={doc.id} />
      <DocDetails doc={doc} space={space} folderNames={folderNames} />
    </aside>
  );
}

function DocTasks({ docId }: { docId: string }) {
  const tasksQuery = useQuery({
    queryKey: ["doc-tasks", docId],
    queryFn: () => todexClient.docs.tasks(docId),
  });
  const tasks = tasksQuery.data;

  return (
    <section aria-label="Used in">
      <SideTitle count={tasks?.length}>Used in</SideTitle>
      {tasks?.map((task) => {
        const href = tasksUrlHelper.routing.buildBoardUrl(
          task.spaceId,
          task.taskKey,
        );
        return (
          <OpenMenu
            key={task.id}
            target={{ href, label: task.summary, spaceColor: null }}
          >
            <Link
              href={href}
              className="-mx-2 flex min-h-8 items-center gap-2.5 rounded-[7px] px-2 text-[13px] outline-none hover:bg-[#1b1b1f] focus-visible:ring-2 focus-visible:ring-ring"
            >
              <StatusGlyph status={task.status} />
              <span className="min-w-0 flex-1 truncate">{task.summary}</span>
              <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                {task.taskKey}
              </span>
            </Link>
          </OpenMenu>
        );
      })}
      {tasks?.length === 0 || tasksQuery.isError ? (
        <p className="py-1 text-[12.5px] text-[#6f6f76]">
          {tasksQuery.isError
            ? "Tasks are unavailable"
            : "Not linked to any task yet"}
        </p>
      ) : null}
    </section>
  );
}

function DocDetails({ doc, space, folderNames }: DocSideProps) {
  const [isMoving, setIsMoving] = useState(false);
  const canMove = doc.databaseId === null;
  const place = (label: string, content: ReactNode) =>
    canMove ? (
      <button
        type="button"
        aria-label={`${label}. Move`}
        className="-mx-1.5 flex min-w-0 items-center gap-1.5 rounded-md px-1.5 text-left hover:bg-[#1b1b1f]"
        onClick={() => setIsMoving(true)}
      >
        {content}
      </button>
    ) : (
      content
    );

  return (
    <section aria-label="Details">
      <SideTitle>Details</SideTitle>
      <dl className="grid grid-cols-[84px_minmax(0,1fr)] gap-y-2.5 text-[13px] [&>dd]:flex [&>dd]:min-w-0 [&>dd]:items-center [&>dt]:text-muted-foreground">
        <dt>Space</dt>
        <dd>
          {space
            ? place(
                `Space: ${space.name}`,
                <>
                  <SpaceTile space={space} size={16} />
                  <span className="truncate">{space.name}</span>
                </>,
              )
            : null}
        </dd>
        {canMove ? (
          <>
            <dt>Folder</dt>
            <dd>
              {place(
                `Folder: ${folderNames.join(" / ") || "None"}`,
                <span className="truncate">
                  {folderNames.join(" / ") || "None"}
                </span>,
              )}
            </dd>
          </>
        ) : null}
        <dt>Research</dt>
        <dd>
          <DocResearchValue docId={doc.id} research={doc.research} />
        </dd>
        <dt>Updated</dt>
        <dd>{formatUpdated(doc.updatedAt)}</dd>
      </dl>
      {isMoving ? (
        <MoveDialog
          item={{ kind: "doc", id: doc.id, name: doc.title }}
          onClose={() => setIsMoving(false)}
        />
      ) : null}
    </section>
  );
}

function SideTitle({ count, children }: { count?: number; children: string }) {
  return (
    <h2 className="mb-1.5 flex items-baseline gap-1.5 text-xs font-semibold text-muted-foreground">
      {children}
      {count != null ? (
        <span className="font-medium tabular-nums text-[#6f6f76]">{count}</span>
      ) : null}
    </h2>
  );
}

interface DocSideProps {
  doc: Doc;
  space?: Space;
  folderNames: string[];
}
