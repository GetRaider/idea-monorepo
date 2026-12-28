"use client";

import type { ReactNode } from "react";

import { CanvasColumn } from "@components/CanvasColumn";

export function SettingsLayout({ children }: SettingsLayoutProps) {
  return <CanvasColumn>{children}</CanvasColumn>;
}

interface SettingsLayoutProps {
  children: ReactNode;
}
