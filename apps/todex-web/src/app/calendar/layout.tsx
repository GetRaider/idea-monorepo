import type { Metadata } from "next";
import type { ReactNode } from "react";

import { CalendarLayout } from "./calendar-layout";

export const metadata: Metadata = {
  title: {
    absolute: "Calendar | Todex",
    template: "%s | Todex",
  },
};

export default function Layout({ children }: LayoutProps) {
  return <CalendarLayout>{children}</CalendarLayout>;
}

interface LayoutProps {
  children: ReactNode;
}
