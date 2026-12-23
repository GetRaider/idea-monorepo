"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { ExecutionSession } from "@repo/api/todex";
import { DropdownMenu, DropdownMenuTrigger } from "@repo/ui";

import { EmptyState } from "@components/empty-state";
import {
  ConfirmDialog,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@components/ui";
import { ClockIcon, EllipsisIcon } from "@components/icons";
import { formatDayAndTime } from "@lib/time-format";
import { todexClient } from "@lib/todex-client";
import { useTimeFormat } from "@lib/use-time-format";

import { TaskCard } from "../planning/task-section.ui";
import { ColumnNote, ExecutionSpaceTile } from "./execution.ui";
import { useExecution } from "./execution-provider";
import { formatDuration } from "./execution-time";
import { SessionEditDialog } from "./session-edit-dialog";

export function SessionHistory({ sessions }: { sessions: ExecutionSession[] }) {
  const {
    actions: { deleteSession },
  } = useExecution();
  const [editId, setEditId] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const edited = sessions.find((session) => session.id === editId);

  return (
    <TaskCard
      title="Past sessions"
      header={
        <span className="ml-2 text-[13px] tabular-nums text-[#6f6f76]">
          {sessions.length}
        </span>
      }
    >
      {sessions.length === 0 ? (
        <EmptyState
          size="lg"
          icon={ClockIcon}
          title="No sessions yet"
          text="Finish a session and it shows up here with its tasks and time."
        />
      ) : (
        <ul>
          {sessions.map((session) => (
            <SessionRow
              key={session.id}
              session={session}
              onEdit={() => setEditId(session.id)}
              onDelete={() => setDeleteId(session.id)}
            />
          ))}
        </ul>
      )}
      {edited ? (
        <SessionEditDialog session={edited} onClose={() => setEditId(null)} />
      ) : null}
      {deleteId ? (
        <ConfirmDialog
          title="Delete session"
          description="This removes the session, its note and the time it recorded."
          confirmLabel="Delete"
          onConfirm={() => deleteSession(deleteId)}
          onClose={() => setDeleteId(null)}
        />
      ) : null}
    </TaskCard>
  );
}

function SessionRow({
  session,
  onEdit,
  onDelete,
}: {
  session: ExecutionSession;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const timeFormat = useTimeFormat();
  const spaces = useQuery({
    queryKey: ["boards"],
    queryFn: () => todexClient.spaces.list(),
  });
  const spaceName = spaces.data?.find(
    (space) => space.id === session.spaceId,
  )?.name;
  const title =
    session.tasks.map((task) => task.summary).join(", ") || session.title;
  const note = noteText(session.notes);

  return (
    <li className="group relative grid min-h-[46px] grid-cols-[minmax(0,1fr)_auto_28px] items-center gap-x-4 border-t border-[#222226] py-2 pl-4 pr-3 text-[13.5px] first:border-t-0 hover:bg-[#1c1c20] md:grid-cols-[minmax(0,1fr)_160px_120px_70px_28px]">
      <button
        type="button"
        aria-label={`Edit session: ${title}`}
        className="min-w-0 text-left after:absolute after:inset-0"
        onClick={onEdit}
      >
        <span className="flex min-w-0 items-baseline gap-2.5">
          <span className="truncate font-medium">{title}</span>
          <span className="max-w-[40%] shrink-0 truncate font-mono text-[11.5px] text-muted-foreground">
            {session.tasks.map((task) => task.taskKey).join(", ")}
          </span>
        </span>
        {note ? (
          <span className="mt-1 block truncate text-xs text-muted-foreground">
            {note}
          </span>
        ) : null}
      </button>
      <span className="flex min-w-0 items-center gap-2 max-md:hidden">
        <ExecutionSpaceTile spaceId={session.spaceId} size={18} />
        <span className="truncate">{spaceName}</span>
      </span>
      <span
        suppressHydrationWarning
        className="truncate tabular-nums text-muted-foreground max-md:hidden"
      >
        {formatDayAndTime(new Date(session.startedAt), timeFormat)}
      </span>
      <span className="text-right tabular-nums">
        {formatDuration(session.duration)}
      </span>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label={`Actions for session: ${title}`}
            className="relative grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-white/10 hover:text-foreground"
          >
            <EllipsisIcon size={14} />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={onEdit}>Edit</DropdownMenuItem>
          <DropdownMenuItem
            className="text-destructive focus:text-destructive"
            onSelect={onDelete}
          >
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </li>
  );
}

/** The note on one line. */
function noteText(html: string) {
  if (!html) return "";
  const spaced = html.replace(/<\/(p|h[1-6]|li|blockquote|pre)>/g, " $&");
  return (
    new DOMParser()
      .parseFromString(spaced, "text/html")
      .body.textContent?.replace(/\s+/g, " ")
      .trim() ?? ""
  );
}
