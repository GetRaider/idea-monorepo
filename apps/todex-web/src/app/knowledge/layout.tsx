import type { Metadata } from "next";
import type { ReactNode } from "react";

import { KnowledgeLayout } from "./knowledge-layout";

export const metadata: Metadata = {
  title: {
    absolute: "Knowledge | Todex",
    template: "%s | Todex",
  },
};

export default function Layout({ children }: LayoutProps) {
  return <KnowledgeLayout>{children}</KnowledgeLayout>;
}

interface LayoutProps {
  children: ReactNode;
}
