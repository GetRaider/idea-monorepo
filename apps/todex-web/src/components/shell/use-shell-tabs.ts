"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import {
  closeTab as closeTabState,
  EMPTY_TABS,
  openTab,
  parseTabsState,
  syncActive,
  type ShellTabsState,
  type TabTarget,
} from "./shell-tabs";

const TABS_STORAGE_KEY = "todex:shell-tabs:v1";
const FRESH_MS = 600;

export function useShellTabs(current: TabTarget) {
  const router = useRouter();
  const [tabsState, setTabsState] = useState<ShellTabsState>(EMPTY_TABS);
  const [loaded, setLoaded] = useState(false);
  const [freshId, setFreshId] = useState<string | null>(null);
  const tabsRef = useRef(tabsState);
  tabsRef.current = tabsState;
  const currentRef = useRef(current);
  currentRef.current = current;

  useEffect(() => {
    setTabsState(parseTabsState(readStorage()));
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    setTabsState((state) => syncActive(state, currentRef.current));
  }, [loaded, current.href, current.label, current.spaceColor]);

  useEffect(() => {
    if (loaded) writeStorage(tabsState);
  }, [loaded, tabsState]);

  useEffect(() => {
    if (!freshId) return;
    const timer = window.setTimeout(() => setFreshId(null), FRESH_MS);
    return () => window.clearTimeout(timer);
  }, [freshId]);

  const openInNewTab = useCallback(
    (target: TabTarget, options: { activate: boolean }) => {
      let openedId = "";
      const next = openTab(tabsRef.current, currentRef.current, target, {
        activate: options.activate,
        createId: () => (openedId = crypto.randomUUID()),
      });
      setTabsState(next);
      setFreshId(openedId);
      if (options.activate) router.push(target.href);
    },
    [router],
  );

  const selectTab = useCallback(
    (id: string) => {
      const tab = tabsRef.current.tabs.find((item) => item.id === id);
      if (!tab) return;
      setTabsState((state) => ({ ...state, activeId: id }));
      router.push(tab.href);
    },
    [router],
  );

  const closeTab = useCallback(
    (id: string) => {
      const previous = tabsRef.current;
      const next = closeTabState(previous, id);
      setTabsState(next);
      if (previous.activeId !== id) return;
      const activated = next.tabs.find((tab) => tab.id === next.activeId);
      if (activated) router.push(activated.href);
    },
    [router],
  );

  return {
    tabs: tabsState.tabs,
    activeTabId: tabsState.activeId,
    freshTabId: freshId,
    openInNewTab,
    selectTab,
    closeTab,
  };
}

function readStorage() {
  try {
    return localStorage.getItem(TABS_STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeStorage(state: ShellTabsState) {
  try {
    if (state.tabs.length === 0) localStorage.removeItem(TABS_STORAGE_KEY);
    else localStorage.setItem(TABS_STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* private mode / quota */
  }
}
