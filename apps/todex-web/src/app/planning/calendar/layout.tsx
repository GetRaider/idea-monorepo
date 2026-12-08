import type { Metadata } from "next";
import type { ReactNode } from "react";

import { PlanningCalendarLayout } from "./planning-calendar-layout";

export const metadata: Metadata = {
  title: {
    absolute: "Calendar | Todex",
    template: "%s | Todex",
  },
};

export default function Layout({ children }: LayoutProps) {
  return <PlanningCalendarLayout>{children}</PlanningCalendarLayout>;
}

interface LayoutProps {
  children: ReactNode;
}
