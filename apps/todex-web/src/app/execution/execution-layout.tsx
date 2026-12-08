"use client";

import type { ReactNode } from "react";

import { CanvasColumn } from "@components/CanvasColumn";
import { ModuleSurface } from "@components/module-surface";

import { ExecutionSidebar } from "./execution-sidebar";

export function ExecutionLayout({ children }: ExecutionLayoutProps) {
  return (
    <ModuleSurface>
      <ExecutionSidebar />
      <CanvasColumn>{children}</CanvasColumn>
    </ModuleSurface>
  );
}

interface ExecutionLayoutProps {
  children: ReactNode;
}
