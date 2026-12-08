import type { Metadata } from "next";
import type { ReactNode } from "react";

import { SettingsLayout } from "./settings-layout";

export const metadata: Metadata = {
  title: "Settings",
};

export default function Layout({ children }: LayoutProps) {
  return <SettingsLayout>{children}</SettingsLayout>;
}

interface LayoutProps {
  children: ReactNode;
}
