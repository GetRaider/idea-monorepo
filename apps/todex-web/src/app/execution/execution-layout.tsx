"use client";

import type { ReactNode } from "react";

import { CanvasColumn } from "@components/CanvasColumn";
import { ModuleSurface } from "@components/module-surface";

export function ExecutionLayout({ children }: ExecutionLayoutProps) {
  return (
    <ModuleSurface>
      <CanvasColumn>{children}</CanvasColumn>
    </ModuleSurface>
  );
}

interface ExecutionLayoutProps {
  children: ReactNode;
}
