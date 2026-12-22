"use client";

import { Suspense, useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";

import { CanvasColumn } from "@components/CanvasColumn";
import { ModuleSurface } from "@components/module-surface";

import { useCalendarEnabled } from "../settings/use-calendar-enabled";
import { CalendarProvider } from "./calendar-provider";

export function CalendarLayout({ children }: CalendarLayoutProps) {
  return (
    <ModuleSurface>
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
    </ModuleSurface>
  );
}

function CalendarModuleGuard({ children }: CalendarModuleGuardProps) {
  const pathname = usePathname() ?? "";
  const router = useRouter();
  const { enabled, isPending } = useCalendarEnabled();
  const blocked = pathname === "/calendar" && (isPending || !enabled);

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
