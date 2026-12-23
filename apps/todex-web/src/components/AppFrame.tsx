"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { TooltipProvider } from "@repo/ui";

import { ExecutionProvider } from "../app/execution/execution-provider";
import { SessionSummaryDialog } from "../app/execution/session-summary-dialog";
import { SpaceDialogsProvider } from "../app/planning/space-dialogs";
import { TasksProvider } from "../app/planning/tasks-provider";
import { AuthGuard } from "./AuthGuard";
import { CreateMenuProvider } from "./create-menu";
import { NavProgress } from "./nav-progress";
import { PlatformSearchProvider } from "./platform-search";
import { AppSidebar, RouteTransition, ShellProvider, TopBar } from "./shell";

export function AppFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  if (
    pathname === "/sign-in" ||
    pathname.startsWith("/sign-in/") ||
    pathname === "/desktop-sign-in" ||
    pathname === "/sign-up"
  ) {
    return <TooltipProvider>{children}</TooltipProvider>;
  }

  if (pathname === "/oauth/consent") {
    return (
      <TooltipProvider>
        <AuthGuard>{children}</AuthGuard>
      </TooltipProvider>
    );
  }

  return (
    <TooltipProvider>
      <AuthGuard>
        <ExecutionProvider>
          <PlatformSearchProvider>
            <CreateMenuProvider>
              <TasksProvider>
                <SessionSummaryDialog />
                <SpaceDialogsProvider>
                  <ShellProvider>
                    <div className="relative flex h-screen overflow-hidden bg-[#09090a]">
                      <NavProgress />
                      <AppSidebar />
                      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
                        <TopBar />
                        <RouteTransition>{children}</RouteTransition>
                      </div>
                    </div>
                  </ShellProvider>
                </SpaceDialogsProvider>
              </TasksProvider>
            </CreateMenuProvider>
          </PlatformSearchProvider>
        </ExecutionProvider>
      </AuthGuard>
    </TooltipProvider>
  );
}
