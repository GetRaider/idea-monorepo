"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { usePresence } from "@repo/ui/lib/use-presence";

import {
  ConfirmDialog,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  TooltipProvider,
} from "@repo/ui";

import {
  ExecutionProvider,
  useExecution,
} from "../app/execution/execution-provider";
import {
  executionSessionTitle,
  formatClock,
} from "../app/execution/execution-time";
import { AgentWidget } from "./agent-widget";
import { AppNavRail } from "./AppNavRail";
import { AuthGuard } from "./AuthGuard";
import { CreateMenu, CreateMenuProvider } from "./create-menu";
import { PauseIcon, PlayIcon } from "./icons";
import { ModuleSidebarProvider, SidebarToggle } from "./module-sidebar";
import { NavProgress } from "./nav-progress";
import { PlatformSearchProvider, SearchButton } from "./platform-search";

export function AppFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  if (pathname === "/sign-in") {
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
              <ModuleSidebarProvider>
                <div className="app-chrome relative flex h-screen flex-col overflow-hidden">
                  <NavProgress />
                  <header className="flex h-14 shrink-0 items-center px-4">
                    <div className="flex shrink-0 items-center gap-2.5">
                      {/* eslint-disable-next-line @next/next/no-img-element -- static logo; next/image flashes on navigation */}
                      <img
                        src="/todex-mark.png"
                        alt="Todex"
                        width={40}
                        height={40}
                        decoding="sync"
                        fetchPriority="high"
                        className="size-10 shrink-0"
                      />
                      <SidebarToggle />
                    </div>
                    <div className="ml-auto flex min-w-0 items-center gap-2">
                      <ExecutionStatusBar />
                      <SearchButton />
                      <CreateMenu />
                    </div>
                  </header>
                  <div className="flex min-h-0 min-w-0 flex-1 pl-1.5">
                    <AppNavRail />
                    <div className="flex min-h-0 min-w-0 flex-1">
                      {children}
                    </div>
                  </div>
                </div>
                <AgentWidget />
              </ModuleSidebarProvider>
            </CreateMenuProvider>
          </PlatformSearchProvider>
        </ExecutionProvider>
      </AuthGuard>
    </TooltipProvider>
  );
}

function ExecutionStatusBar() {
  const [finishOpen, setFinishOpen] = useState(false);
  const {
    state: { session, tasks },
    actions: { pause, resume, complete },
    meta: { shownSeconds, tracking, isCompleting },
  } = useExecution();
  const [heldSession, setHeldSession] = useState(session);

  useEffect(() => {
    if (session) setHeldSession(session);
  }, [session]);

  const shown = session ?? heldSession;
  if (!shown) return null;

  const title = executionSessionTitle({
    title: shown.title,
    startedAt: shown.startedAt,
    spaceName: tasks[0]?.spaceName ?? null,
  });

  return (
    <ExecutionStatusPresence
      open={session != null}
      onExited={() => setHeldSession(null)}
    >
      {(state, statusRef) => (
        <>
          <span
            ref={statusRef}
            data-state={state}
            className="data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0 data-[state=open]:slide-in-from-top-2 data-[state=closed]:slide-out-to-top-2 duration-base data-[state=open]:ease-out-soft data-[state=closed]:ease-in-soft fill-mode-both motion-reduce:animate-none"
          >
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label={`Active execution session: ${title}`}
                  className="flex h-8 min-w-0 max-w-xs items-center gap-2 rounded-lg px-2 text-[#c8c8c4] transition-colors hover:bg-white/5 hover:text-foreground"
                >
                  {tracking ? <PauseIcon size={16} /> : <PlayIcon size={16} />}
                  <span className="text-xs font-medium tabular-nums leading-none">
                    {shownSeconds == null ? "—" : formatClock(shownSeconds)}
                  </span>
                  <span className="min-w-0 truncate text-sm">{title}</span>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem asChild>
                  <Link href="/execution/session">Open Session</Link>
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={() => (tracking ? pause() : resume())}
                >
                  {tracking ? "Pause" : "Resume"}
                </DropdownMenuItem>
                <DropdownMenuItem
                  disabled={isCompleting}
                  onSelect={() => setFinishOpen(true)}
                >
                  Finish
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </span>
          {finishOpen ? (
            <ConfirmDialog
              title="Finish execution"
              description="Unfinished tasks stay as they are. This session is saved to History."
              confirmLabel="Finish"
              onConfirm={() => {
                complete();
                setFinishOpen(false);
              }}
              onClose={() => setFinishOpen(false)}
            />
          ) : null}
        </>
      )}
    </ExecutionStatusPresence>
  );
}

function ExecutionStatusPresence({
  open,
  onExited,
  children,
}: ExecutionStatusPresenceProps) {
  const { state, requestClose, ref } = usePresence({ onExited, exitMs: 200 });

  useEffect(() => {
    if (!open) requestClose();
  }, [open, requestClose]);

  return children(state, ref);
}

interface ExecutionStatusPresenceProps {
  open: boolean;
  onExited: () => void;
  children: (
    state: "open" | "closed",
    statusRef: (node: HTMLElement | null) => void,
  ) => ReactNode;
}
