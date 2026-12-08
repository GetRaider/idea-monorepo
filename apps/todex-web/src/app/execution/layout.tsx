import type { Metadata } from "next";
import type { ReactNode } from "react";

import { ExecutionLayout } from "./execution-layout";

export const metadata: Metadata = {
  title: {
    absolute: "Execution | Todex",
    template: "%s | Todex",
  },
};

export default function Layout({ children }: LayoutProps) {
  return <ExecutionLayout>{children}</ExecutionLayout>;
}

interface LayoutProps {
  children: ReactNode;
}
