"use client";

import { Suspense, useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";

import { CanvasColumn } from "@components/CanvasColumn";
import { useHydrated } from "@lib/use-hydrated";

import { useCalendarEnabled } from "../settings/use-calendar-enabled";
import { CalendarProvider } from "./calendar-provider";

export function CalendarLayout({ children }: CalendarLayoutProps) {
  return (
    <CanvasColumn>
      <Suspense>
        <CalendarModuleGuard>
          <CalendarProvider>
            <div className="flex min-h-0 min-w-0 flex-1 flex-col">
              {children}
            </div>
          </CalendarProvider>
        </CalendarModuleGuard>
      </Suspense>
    </CanvasColumn>
  );
}

function CalendarModuleGuard({ children }: CalendarModuleGuardProps) {
  const pathname = usePathname() ?? "";
  const router = useRouter();
  const isHydrated = useHydrated();
  const { enabled, isPending } = useCalendarEnabled();
  // While the setting loads the calendar loads next to it, not after it.
  const blocked =
    !isHydrated || (pathname === "/calendar" && !isPending && !enabled);

  useEffect(() => {
    if (pathname !== "/calendar" || isPending || enabled) return;
    router.replace("/overview");
  }, [enabled, isPending, pathname, router]);

  if (blocked) return null;
  return children;
}

interface CalendarLayoutProps {
  children: ReactNode;
}

interface CalendarModuleGuardProps {
  children: ReactNode;
}
