"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Skeleton } from "@repo/ui";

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

  useEffect(() => {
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
    container.animate(FADE_IN, { duration: 180, easing: "ease-out" });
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
      className="absolute inset-0 z-10 mb-2 mr-2 flex flex-col gap-4 rounded-xl border border-white/[0.06] bg-[#131313] px-4 pt-5 xl:px-8"
    >
      <Skeleton className="h-[23px] w-40" />
      <Skeleton className="h-8 w-full max-w-md" />
      <div className="mt-2 flex flex-col gap-2.5">
        {Array.from({ length: 6 }, (_, index) => (
          <Skeleton key={index} className="h-10 w-full" />
        ))}
      </div>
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
