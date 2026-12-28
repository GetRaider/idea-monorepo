"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import { Skeleton } from "@repo/ui";

import { ListSkeleton } from "@components/list-skeleton";

import { pageKind, routeKey } from "./shell-routes";

const SKELETON_MS = 450;
const VISITED_STORAGE_KEY = "todex:visited-pages";
const FADE_IN: Keyframe[] = [
  { opacity: 0, transform: "translateY(4px)" },
  { opacity: 1, transform: "none" },
];

/** Fades content in and resets scroll on route change; shows a skeleton on a page's first visit in a session. */
export function RouteTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "";
  const key = routeKey(pathname);
  const kind = pageKind(pathname);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const previousKeyRef = useRef(key);
  const [skeletonKind, setSkeletonKind] = useState<string | null>(null);

  // Before paint, or the page would flash under the skeleton.
  useLayoutEffect(() => {
    if (markVisited(kind)) setSkeletonKind(kind);
  }, [kind]);

  useEffect(() => {
    if (!skeletonKind) return;
    const timer = window.setTimeout(() => setSkeletonKind(null), SKELETON_MS);
    return () => window.clearTimeout(timer);
  }, [skeletonKind]);

  useEffect(() => {
    if (previousKeyRef.current === key) return;
    previousKeyRef.current = key;
    const container = containerRef.current;
    if (!container) return;
    container.querySelectorAll<HTMLElement>("*").forEach((element) => {
      if (element.scrollTop > 0) element.scrollTop = 0;
    });
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    container.animate(FADE_IN, {
      duration: 220,
      easing: "cubic-bezier(0.32, 0.72, 0, 1)",
    });
  }, [key]);

  return (
    <div ref={containerRef} className="relative flex min-h-0 min-w-0 flex-1">
      {children}
      {skeletonKind === kind ? <PageSkeleton /> : null}
    </div>
  );
}

function PageSkeleton() {
  return (
    <div
      aria-hidden
      data-page-skeleton=""
      className="pointer-events-none absolute inset-0 z-10 flex animate-[page-skeleton_450ms_ease-out_forwards] flex-col gap-[22px] bg-[#0f0f10] px-4 pt-5 xl:px-8"
    >
      <div className="flex flex-col gap-2.5">
        <Skeleton className="h-[26px] w-44" />
        <Skeleton className="h-3 w-32" />
      </div>
      <ListSkeleton />
    </div>
  );
}

/** Returns true the first time a page kind is seen in this session. */
function markVisited(kind: string) {
  try {
    const visited: string[] = JSON.parse(
      sessionStorage.getItem(VISITED_STORAGE_KEY) ?? "[]",
    );
    if (visited.includes(kind)) return false;
    sessionStorage.setItem(
      VISITED_STORAGE_KEY,
      JSON.stringify([...visited, kind]),
    );
    return true;
  } catch {
    return false;
  }
}
