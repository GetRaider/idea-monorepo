"use client";

import type { ReactNode } from "react";

import { CanvasColumn } from "@components/CanvasColumn";

export function ExecutionLayout({ children }: ExecutionLayoutProps) {
  return <CanvasColumn>{children}</CanvasColumn>;
}

interface ExecutionLayoutProps {
  children: ReactNode;
}
