import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: { absolute: "Time distribution | Todex" },
};

export default function Layout({ children }: LayoutProps) {
  return children;
}

interface LayoutProps {
  children: ReactNode;
}
