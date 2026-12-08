import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Sign in",
};

export default function Layout({ children }: LayoutProps) {
  return children;
}

interface LayoutProps {
  children: ReactNode;
}
