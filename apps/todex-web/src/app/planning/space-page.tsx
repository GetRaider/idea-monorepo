"use client";

import { useEffect } from "react";
import { notFound, usePathname, useRouter } from "next/navigation";

import { Skeleton, cn } from "@repo/ui";

import { ListSkeleton } from "@components/list-skeleton";
import { tasksUrlHelper } from "@/helpers/tasks-url.helper";
import { useSkeletonGate } from "@lib/use-skeleton-gate";

import { InboxList } from "./inbox-list";
import { SpaceCounters } from "./space-counters";
import { SpaceGoals } from "./space-goals";
import { SpaceKnowledge } from "./space-knowledge";
import { TaskList } from "./task-list";
import { useTasks } from "./tasks-provider";

/** A Space section or Inbox, with the open task or epic, as the address says. */
export function SpacePage() {
  const router = useRouter();
  const path = tasksUrlHelper.routing.parsePathname(usePathname());
  const {
    state: { selectedBoard, view },
    meta: { isLoading },
  } = useTasks();
  const gate = useSkeletonGate(isLoading);
  const inboxHref =
    path?.kind === "board" && path.spaceId && selectedBoard?.isInbox
      ? tasksUrlHelper.routing.buildBoardUrl(selectedBoard, path.taskKey)
      : null;

  useEffect(() => {
    if (inboxHref) router.replace(inboxHref);
  }, [inboxHref, router]);

  if (!path) notFound();

  if (gate.hold) return <div className="flex-1" />;
  if (gate.showSkeleton) return <SpaceListSkeleton />;

  if (!selectedBoard || view.kind !== "board") {
    return (
      <p className="px-6 py-10 text-sm text-muted-foreground">
        Space not found.
      </p>
    );
  }

  // Inbox has no tabs.
  if (path.kind === "tab" && selectedBoard.isInbox) notFound();

  return (
    <div
      className={cn(
        "flex min-h-0 min-w-0 flex-1 flex-col",
        gate.contentClassName,
      )}
    >
      {selectedBoard.isInbox ? (
        <InboxList space={selectedBoard} />
      ) : path.kind !== "tab" ? (
        <TaskList />
      ) : path.tab === "knowledge" ? (
        <SpaceKnowledge space={selectedBoard} />
      ) : path.tab === "goals" ? (
        <SpaceGoals space={selectedBoard} />
      ) : (
        <SpaceCounters space={selectedBoard} />
      )}
    </div>
  );
}

function SpaceListSkeleton() {
  return (
    <section
      className="flex min-h-0 min-w-0 flex-1 flex-col overflow-auto px-4 pb-6 pt-5 xl:px-8"
      aria-busy="true"
      aria-label="Loading"
    >
      <div className="mb-6 flex items-start justify-between gap-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-8 w-24" />
      </div>
      <ListSkeleton rows={8} />
    </section>
  );
}
