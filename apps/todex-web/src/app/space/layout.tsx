import type { Metadata } from "next";
import type { ReactNode } from "react";

import { PlanningLayout } from "../planning/planning-layout";

export const metadata: Metadata = {
  title: {
    absolute: "Planning | Todex",
    template: "%s | Todex",
  },
};

export default function Layout({ children }: LayoutProps) {
  return <PlanningLayout>{children}</PlanningLayout>;
}

interface LayoutProps {
  children: ReactNode;
}
