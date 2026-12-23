"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";

import { useHydrated } from "@lib/use-hydrated";

import { useCountersEnabled } from "../../settings/use-counters-enabled";

/** Counters pages are reachable only while the module is turned on. */
export function CountersLayout({ children }: CountersLayoutProps) {
  const router = useRouter();
  const isHydrated = useHydrated();
  const { enabled, isPending } = useCountersEnabled();

  useEffect(() => {
    if (!isPending && !enabled) router.replace("/overview");
  }, [enabled, isPending, router]);

  if (!isHydrated || !enabled) return null;
  return children;
}

interface CountersLayoutProps {
  children: ReactNode;
}
