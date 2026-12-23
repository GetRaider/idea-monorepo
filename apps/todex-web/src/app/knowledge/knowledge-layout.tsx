"use client";

import type { ReactNode } from "react";

import { CanvasColumn } from "@components/CanvasColumn";

import { DocsProvider } from "./docs-provider";

export function KnowledgeLayout({ children }: KnowledgeLayoutProps) {
  return (
    <DocsProvider>
      <CanvasColumn>{children}</CanvasColumn>
    </DocsProvider>
  );
}

interface KnowledgeLayoutProps {
  children: ReactNode;
}
