"use client";

import type { ReactNode } from "react";
import { cn } from "@repo/ui";

import {
  pageCanvasClassName,
  pageTitleClassName,
  SectionTabs,
  type SectionTab,
} from "@components/shell";

import { ExecutionCapacityCard } from "./execution-capacity-card";
import { useExecution } from "./execution-provider";
import { isFinishedTask } from "./execution-time";

export function ExecutionCanvas({
  title = "Execution",
  children,
}: ExecutionCanvasProps) {
  return (
    <section
      className={cn(
        "flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto",
        pageCanvasClassName,
      )}
    >
      <header className="mb-6 flex shrink-0 flex-wrap-reverse items-stretch justify-between gap-x-6 border-b border-white/[0.06]">
        <div className="flex flex-col justify-end gap-4">
          <h1 className={pageTitleClassName}>{title}</h1>
          <ExecutionTabs />
        </div>
        <div className="mb-2 flex max-w-full">
          <ExecutionCapacityCard />
        </div>
      </header>
      {children}
    </section>
  );
}

function ExecutionTabs() {
  const {
    state: { session, queue },
  } = useExecution();
  const queuedCount = queue.filter((item) => !isFinishedTask(item.task)).length;
  const tabs: SectionTab[] = [
    { href: "/execution", label: "Queue", count: queuedCount },
    { href: "/execution/history", label: "History" },
  ];
  if (session) {
    tabs.unshift({
      href: "/execution/session",
      label: "Session",
      indicator: (
        <span
          role="img"
          aria-label="live"
          className="size-1.5 rounded-full bg-emerald-400"
        />
      ),
    });
  }

  return <SectionTabs label="Execution" tabs={tabs} className="border-b-0" />;
}

interface ExecutionCanvasProps {
  title?: string;
  children: ReactNode;
}
