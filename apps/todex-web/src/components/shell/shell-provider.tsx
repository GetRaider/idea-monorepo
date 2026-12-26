"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { useTasks } from "@/app/planning/tasks-provider";

import { recordRecent, type RecentItem } from "./recents";
import { defaultCrumbs, tabLabel, type Crumb } from "./shell-routes";
import type { ShellTab, TabTarget } from "./shell-tabs";
import { useShellTabs } from "./use-shell-tabs";

const SIDEBAR_COLLAPSED_KEY = "todex:sidebar-collapsed";
const NARROW_QUERY = "(max-width: 1099px)";

const ShellContext = createContext<ShellContextValue | null>(null);
const collapsedListeners = new Set<() => void>();

export function ShellProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const storedCollapsed = useSyncExternalStore(
    subscribeStoredCollapsed,
    readStoredCollapsed,
    () => null,
  );
  const narrowViewport = useSyncExternalStore(
    subscribeNarrowViewport,
    () => window.matchMedia(NARROW_QUERY).matches,
    () => false,
  );
  const sidebarCollapsed = storedCollapsed ?? narrowViewport;
  const [pageCrumbs, setPageCrumbs] = useState<Crumb[] | null>(null);
  const pathname = usePathname() ?? "";
  const searchParams = useSearchParams();
  const {
    state: { boards },
  } = useTasks();
  const crumbs = useMemo(
    () => pageCrumbs ?? defaultCrumbs(pathname, boards),
    [pageCrumbs, pathname, boards],
  );
  const search = searchParams.toString();
  const { tabs, activeTabId, freshTabId, openInNewTab, selectTab, closeTab } =
    useShellTabs({
      href: search ? `${pathname}?${search}` : pathname,
      label: tabLabel(crumbs),
      spaceColor: crumbs[0]?.spaceColor ?? null,
    });

  const toggleSidebar = useCallback(
    () => writeStoredCollapsed(!sidebarCollapsed),
    [sidebarCollapsed],
  );

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (!event.metaKey || event.shiftKey || event.altKey || event.repeat) {
        return;
      }
      if (event.key === "\\") {
        event.preventDefault();
        toggleSidebar();
      }
      if (event.key === ",") {
        event.preventDefault();
        router.push("/settings");
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [router, toggleSidebar]);

  const value = useMemo(
    () => ({
      state: {
        sidebarCollapsed,
        crumbs,
        tabs,
        activeTabId,
        freshTabId,
      },
      actions: {
        toggleSidebar,
        setPageCrumbs,
        openInNewTab,
        selectTab,
        closeTab,
      },
    }),
    [
      sidebarCollapsed,
      crumbs,
      tabs,
      activeTabId,
      freshTabId,
      toggleSidebar,
      openInNewTab,
      selectTab,
      closeTab,
    ],
  );

  return (
    <ShellContext.Provider value={value}>{children}</ShellContext.Provider>
  );
}

export function useShell() {
  const context = useContext(ShellContext);
  if (!context) throw new Error("useShell must be used inside ShellProvider");
  return context;
}

/**
 * Publishes the current page's breadcrumbs; `null` falls back to the route defaults.
 * With `recent`, the page is also recorded for the "+" menu's Recent list.
 */
export function usePageCrumbs(
  crumbs: Crumb[] | null,
  recent?: Pick<RecentItem, "kind" | "id" | "task">,
) {
  const {
    actions: { setPageCrumbs },
  } = useShell();
  const crumbsKey = crumbs ? JSON.stringify(crumbs) : null;
  const recentKind = recent?.kind;
  const recentId = recent?.id;
  const recentTaskKey = recent?.task?.taskKey;
  const recentTaskStatus = recent?.task?.status;

  useEffect(() => {
    if (!crumbsKey) return;
    const parsed = JSON.parse(crumbsKey) as Crumb[];
    setPageCrumbs(parsed);
    if (recentKind && recentId) {
      recordRecent({
        kind: recentKind,
        id: recentId,
        label: parsed.at(-1)?.label ?? "Untitled",
        href: `${window.location.pathname}${window.location.search}`,
        ...(recentTaskKey && recentTaskStatus
          ? { task: { taskKey: recentTaskKey, status: recentTaskStatus } }
          : {}),
      });
    }
    return () => setPageCrumbs(null);
  }, [
    crumbsKey,
    recentKind,
    recentId,
    recentTaskKey,
    recentTaskStatus,
    setPageCrumbs,
  ]);
}

function readStoredCollapsed() {
  try {
    const raw = localStorage.getItem(SIDEBAR_COLLAPSED_KEY);
    if (raw === "true") return true;
    if (raw === "false") return false;
  } catch {
    /* storage unavailable */
  }
  return null;
}

function writeStoredCollapsed(collapsed: boolean) {
  try {
    localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(collapsed));
  } catch {
    /* private mode / quota */
  }
  collapsedListeners.forEach((listener) => listener());
}

function subscribeStoredCollapsed(listener: () => void) {
  collapsedListeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    collapsedListeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function subscribeNarrowViewport(listener: () => void) {
  const query = window.matchMedia(NARROW_QUERY);
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
}

interface ShellContextValue {
  state: {
    sidebarCollapsed: boolean;
    crumbs: Crumb[];
    tabs: ShellTab[];
    activeTabId: string | null;
    freshTabId: string | null;
  };
  actions: {
    toggleSidebar: () => void;
    setPageCrumbs: (crumbs: Crumb[] | null) => void;
    openInNewTab: (target: TabTarget, options: { activate: boolean }) => void;
    selectTab: (id: string) => void;
    closeTab: (id: string) => void;
  };
}
