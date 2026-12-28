import { useCallback, useEffect, useState } from "react";

const STORAGE_KEY = "todex:goal-views:v1";

/** Table or board for each section of a goals page, remembered on this browser. */
export function useGoalViews(pageKey: string) {
  const [views, setViews] = useState<Record<string, GoalView>>({});

  useEffect(() => setViews(readViews()), []);

  const setView = useCallback(
    (section: string, view: GoalView) => {
      const next = { ...readViews(), [`${pageKey}:${section}`]: view };
      setViews(next);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        /* private mode / quota */
      }
    },
    [pageKey],
  );

  return {
    viewOf: (section: string): GoalView =>
      views[`${pageKey}:${section}`] === "board" ? "board" : "table",
    setView,
  };
}

function readViews(): Record<string, GoalView> {
  try {
    const parsed: unknown = JSON.parse(
      localStorage.getItem(STORAGE_KEY) ?? "{}",
    );
    return typeof parsed === "object" && parsed !== null
      ? (parsed as Record<string, GoalView>)
      : {};
  } catch {
    return {};
  }
}

export type GoalView = "table" | "board";
