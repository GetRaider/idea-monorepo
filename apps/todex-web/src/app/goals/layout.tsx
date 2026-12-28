import type { Metadata } from "next";
import type { ReactNode } from "react";

import { CanvasColumn } from "@components/CanvasColumn";

export const metadata: Metadata = {
  title: { absolute: "Goals | Todex", template: "%s | Todex" },
};

export default function Layout({ children }: LayoutProps) {
  return <CanvasColumn>{children}</CanvasColumn>;
}

interface LayoutProps {
  children: ReactNode;
}
