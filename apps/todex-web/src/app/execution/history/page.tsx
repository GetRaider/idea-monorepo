"use client";

import { ListSkeleton } from "@components/list-skeleton";
import { useSkeletonGate } from "@lib/use-skeleton-gate";

import { ExecutionCanvas } from "../execution-canvas";
import { useExecution } from "../execution-provider";
import { SessionHistory } from "../session-history";

export default function ExecutionHistoryPage() {
  const {
    state: { sessions, isLoading, isError },
  } = useExecution();
  const completed = sessions.filter((session) => session.endedAt != null);
  const gate = useSkeletonGate(isLoading);

  return (
    <ExecutionCanvas>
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
          <SessionHistory sessions={completed} />
        </div>
      )}
    </ExecutionCanvas>
  );
}
