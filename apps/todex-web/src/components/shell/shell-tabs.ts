export const EMPTY_TABS: ShellTabsState = { tabs: [], activeId: null };

export function openTab(
  state: ShellTabsState,
  current: TabTarget,
  target: TabTarget,
  options: { activate: boolean; createId: () => string },
): ShellTabsState {
  if (state.tabs.length === 0) {
    const currentTab: ShellTab = { id: options.createId(), ...current };
    const opened: ShellTab = { id: options.createId(), ...target };
    return {
      tabs: [currentTab, opened],
      activeId: options.activate ? opened.id : currentTab.id,
    };
  }
  const opened: ShellTab = { id: options.createId(), ...target };
  const activeIndex = state.tabs.findIndex((tab) => tab.id === state.activeId);
  const tabs = [...state.tabs];
  tabs.splice(activeIndex + 1, 0, opened);
  return { tabs, activeId: options.activate ? opened.id : state.activeId };
}

export function closeTab(state: ShellTabsState, id: string): ShellTabsState {
  const index = state.tabs.findIndex((tab) => tab.id === id);
  if (index === -1) return state;
  const tabs = state.tabs.filter((tab) => tab.id !== id);
  if (tabs.length <= 1) return EMPTY_TABS;
  if (state.activeId !== id) return { tabs, activeId: state.activeId };
  const neighbour = tabs[index] ?? tabs[index - 1] ?? null;
  return { tabs, activeId: neighbour?.id ?? null };
}

export function syncActive(
  state: ShellTabsState,
  current: TabTarget,
): ShellTabsState {
  const active = state.tabs.find((tab) => tab.id === state.activeId);
  if (
    !active ||
    (active.href === current.href &&
      active.label === current.label &&
      active.spaceColor === current.spaceColor)
  ) {
    return state;
  }
  return {
    ...state,
    tabs: state.tabs.map((tab) =>
      tab.id === active.id ? { ...tab, ...current } : tab,
    ),
  };
}

export function parseTabsState(raw: string | null): ShellTabsState {
  try {
    const parsed = JSON.parse(raw ?? "null") as ShellTabsState | null;
    if (!parsed || !Array.isArray(parsed.tabs) || parsed.tabs.length < 2) {
      return EMPTY_TABS;
    }
    const activeId = parsed.tabs.some((tab) => tab.id === parsed.activeId)
      ? parsed.activeId
      : (parsed.tabs[0]?.id ?? null);
    return { tabs: parsed.tabs, activeId };
  } catch {
    return EMPTY_TABS;
  }
}

export interface ShellTab extends TabTarget {
  id: string;
}

export interface TabTarget {
  href: string;
  label: string;
  spaceColor: string | null;
}

export interface ShellTabsState {
  tabs: ShellTab[];
  activeId: string | null;
}
