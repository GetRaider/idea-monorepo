import type { Metadata } from "next";
import type { ReactNode } from "react";

import { OverviewLayout } from "./overview-layout";

export const metadata: Metadata = {
  title: "Overview",
};

export default function Layout({ children }: LayoutProps) {
  return <OverviewLayout>{children}</OverviewLayout>;
}

interface LayoutProps {
  children: ReactNode;
}
