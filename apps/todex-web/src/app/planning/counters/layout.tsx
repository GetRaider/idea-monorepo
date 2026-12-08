import type { Metadata } from "next";
import type { ReactNode } from "react";

import { CountersLayout } from "./counters-layout";

export const metadata: Metadata = {
  title: { absolute: "Counters | Todex" },
};

export default function Layout({ children }: LayoutProps) {
  return <CountersLayout>{children}</CountersLayout>;
}

interface LayoutProps {
  children: ReactNode;
}
