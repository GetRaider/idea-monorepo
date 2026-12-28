import type { Metadata } from "next";
import type { ReactNode } from "react";

import { CanvasColumn } from "@components/CanvasColumn";

import { CountersLayout } from "./counters-layout";

export const metadata: Metadata = {
  title: { absolute: "Counters | Todex", template: "%s | Todex" },
};

export default function Layout({ children }: LayoutProps) {
  return (
    <CountersLayout>
      <CanvasColumn>{children}</CanvasColumn>
    </CountersLayout>
  );
}

interface LayoutProps {
  children: ReactNode;
}
