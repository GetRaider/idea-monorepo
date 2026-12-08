"use client";

import { ListSkeleton } from "@components/list-skeleton";
import { useSkeletonGate } from "@lib/use-skeleton-gate";

import { useExecution } from "../execution-provider";
import { ExecutionSessionList } from "../execution-session-list";
import { ExecutionCanvas } from "../execution-canvas";

export default function ExecutionHistoryPage() {
  const {
    state: { sessions, isLoading, isError },
    actions: { updateSession, deleteSession },
  } = useExecution();
  const completed = sessions.filter((session) => session.endedAt != null);
  const gate = useSkeletonGate(isLoading);

  return (
    <ExecutionCanvas title="History">
      {gate.hold ? (
        <div className="flex-1" />
      ) : gate.showSkeleton ? (
        <ListSkeleton rows={6} />
      ) : isError ? (
        <p className="text-sm text-muted-foreground">
          Could not load execution.
        </p>
      ) : (
        <div className={gate.contentClassName}>
          <ExecutionSessionList
            sessions={completed}
            empty="No completed executions yet."
            onUpdate={updateSession}
            onDelete={deleteSession}
          />
        </div>
      )}
    </ExecutionCanvas>
  );
}
