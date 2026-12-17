"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";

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
    () => ({ state: { sidebarCollapsed }, actions: { toggleSidebar } }),
    [sidebarCollapsed, toggleSidebar],
  );

  return <ShellContext.Provider value={value}>{children}</ShellContext.Provider>;
}

export function useShell() {
  const context = useContext(ShellContext);
  if (!context) throw new Error("useShell must be used inside ShellProvider");
  return context;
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
  state: { sidebarCollapsed: boolean };
  actions: { toggleSidebar: () => void };
}
