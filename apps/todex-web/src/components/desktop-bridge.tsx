"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";

import { useExecution } from "../app/execution/execution-provider";
import {
  desktopSession,
  type DesktopApp,
  type DesktopCommand,
} from "./desktop-session";

/** Shows the running session in the menu bar of the desktop app and runs what is picked there. */
export function DesktopBridge() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const {
    state: { session, tasks, isLoading },
    actions: { pause, resume, finish, setCounting },
    meta: { tracking, mode, goalMinutes, isFinishing },
  } = useExecution();

  const runRef = useRef<(command: DesktopCommand) => void>(() => undefined);
  runRef.current = (command) => {
    switch (command.type) {
      case "pause":
        return pause();
      case "resume":
        return resume();
      case "finish":
        return finish();
      case "setCounting":
        return setCounting(command.taskId, command.counting);
      case "open":
        return router.push(command.path);
    }
  };

  useEffect(
    () => window.todexDesktop?.onCommand((command) => runRef.current(command)),
    [],
  );

  // A hidden window never gets the focus that refetches what changed elsewhere.
  useEffect(() => {
    if (!window.todexDesktop) return;
    const timer = window.setInterval(
      () =>
        void queryClient.invalidateQueries({
          queryKey: ["execution", "state"],
        }),
      REFRESH_MS,
    );
    return () => window.clearInterval(timer);
  }, [queryClient]);

  useEffect(() => {
    if (!window.todexDesktop || isLoading) return;
    window.todexDesktop.publishSession(
      session &&
        desktopSession({
          title: session.title,
          tasks,
          mode,
          goalMinutes,
          isRunning: tracking,
          isFinishing,
          now: new Date(),
        }),
    );
  }, [session, tasks, mode, goalMinutes, tracking, isFinishing, isLoading]);

  return null;
}

const REFRESH_MS = 60_000;

declare global {
  interface Window {
    todexDesktop?: DesktopApp;
  }
}
