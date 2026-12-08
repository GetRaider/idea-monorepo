"use client";

import type { ReactNode } from "react";

import { CanvasColumn } from "@components/CanvasColumn";
import { ModuleSurface } from "@components/module-surface";

export function OverviewLayout({ children }: OverviewLayoutProps) {
  return (
    <ModuleSurface>
      <CanvasColumn>{children}</CanvasColumn>
    </ModuleSurface>
  );
}

interface OverviewLayoutProps {
  children: ReactNode;
}
