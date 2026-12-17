"use client";

import type { ReactNode } from "react";

import { CanvasColumn } from "@components/CanvasColumn";
import { ModuleSurface } from "@components/module-surface";

import { DocsProvider } from "./docs-provider";

export function KnowledgeLayout({ children }: KnowledgeLayoutProps) {
  return (
    <DocsProvider>
      <ModuleSurface>
        <CanvasColumn>{children}</CanvasColumn>
      </ModuleSurface>
    </DocsProvider>
  );
}

interface KnowledgeLayoutProps {
  children: ReactNode;
}
