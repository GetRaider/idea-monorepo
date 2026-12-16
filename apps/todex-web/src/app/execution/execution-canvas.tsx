"use client";

import type { ReactNode } from "react";

import { useOpenCreateMenu } from "@components/create-menu";
import { NewButton } from "@components/new-button";
import { SectionTabs, type SectionTab } from "@components/shell";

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
    <section className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden px-6 pb-6 pt-3">
      <div className="mb-4 flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {actions ?? <NewButton onClick={openCreateMenu} />}
      </div>
      <ExecutionTabs />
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

  return <SectionTabs label="Execution" className="mb-6" tabs={tabs} />;
}
