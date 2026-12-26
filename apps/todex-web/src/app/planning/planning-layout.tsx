"use client";

import type { ReactNode } from "react";

import { CanvasColumn } from "@components/CanvasColumn";

import { BoardPreferencesProvider } from "./board-preferences-provider";
import { TaskView } from "./task-view";

export function PlanningLayout({ children }: PlanningLayoutProps) {
  return (
    <BoardPreferencesProvider>
      <CanvasColumn>
        <div className="flex min-h-0 min-w-0 flex-1">
          <div className="flex min-h-0 min-w-0 flex-1 flex-col">{children}</div>
          <TaskView />
        </div>
      </CanvasColumn>
    </BoardPreferencesProvider>
  );
}

interface PlanningLayoutProps {
  children: ReactNode;
}
