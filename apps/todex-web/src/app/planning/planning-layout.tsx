"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";

import { CanvasColumn } from "@components/CanvasColumn";
import { ModuleSurface } from "@components/module-surface";

import { BoardPreferencesProvider } from "./board-preferences-provider";
import { TaskView } from "./task-view";

export function PlanningLayout({ children }: PlanningLayoutProps) {
  return (
    <BoardPreferencesProvider>
      <ModuleSurface>
        <PlanningCanvas>{children}</PlanningCanvas>
      </ModuleSurface>
    </BoardPreferencesProvider>
  );
}

function PlanningCanvas({ children }: PlanningCanvasProps) {
  const pathname = usePathname() ?? "";
  const calendar = pathname.startsWith("/planning/calendar");

  return (
    <CanvasColumn>
      <div className="flex min-h-0 min-w-0 flex-1">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">{children}</div>
        {calendar ? null : <TaskView />}
      </div>
    </CanvasColumn>
  );
}

interface PlanningLayoutProps {
  children: ReactNode;
}

interface PlanningCanvasProps {
  children: ReactNode;
}
