"use client";

import type { ReactNode } from "react";

import { useOpenCreateMenu } from "@components/create-menu";
import { NewButton } from "@components/new-button";
import {
  PageHeader,
  pageCanvasClassName,
  SectionTabs,
  type SectionTab,
} from "@components/shell";
import { cn } from "@repo/ui";

import { useExecution } from "./execution-provider";

export function ExecutionCanvas({
  title,
  actions,
  children,
}: {
  title: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const openCreateMenu = useOpenCreateMenu();

  return (
    <section
      className={cn(
        "flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden",
        pageCanvasClassName,
      )}
    >
      <PageHeader
        title={title}
        actions={actions ?? <NewButton onClick={openCreateMenu} />}
      >
        <ExecutionTabs />
      </PageHeader>
      {children}
    </section>
  );
}

function ExecutionTabs() {
  const {
    state: { session, queue },
  } = useExecution();
  const tabs: SectionTab[] = [
    { href: "/execution", label: "Queue", count: queue.length },
    { href: "/execution/history", label: "History" },
  ];
  if (session) {
    tabs.unshift({
      href: "/execution/session",
      label: "Session",
      indicator: (
        <span
          aria-label="live"
          className="size-1.5 rounded-full bg-emerald-400"
        />
      ),
    });
  }

  return <SectionTabs label="Execution" tabs={tabs} />;
}
