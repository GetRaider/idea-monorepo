"use client";

import type { ReactNode } from "react";

import { CanvasColumn } from "@components/CanvasColumn";
import { ModuleSurface } from "@components/module-surface";

export function SettingsLayout({ children }: SettingsLayoutProps) {
  return (
    <ModuleSurface>
      <CanvasColumn>{children}</CanvasColumn>
    </ModuleSurface>
  );
}

interface SettingsLayoutProps {
  children: ReactNode;
}
