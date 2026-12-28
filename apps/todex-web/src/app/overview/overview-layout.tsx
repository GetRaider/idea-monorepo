"use client";

import type { ReactNode } from "react";

import { CanvasColumn } from "@components/CanvasColumn";

export function OverviewLayout({ children }: OverviewLayoutProps) {
  return <CanvasColumn>{children}</CanvasColumn>;
}

interface OverviewLayoutProps {
  children: ReactNode;
}
