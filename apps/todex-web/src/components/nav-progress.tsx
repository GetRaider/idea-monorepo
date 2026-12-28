"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

/** A fast page never shows the bar. */
const SHOW_DELAY_MS = 150;

/** Creeps towards the end while a page loads, then runs out and fades. */
export function NavProgress() {
  const pathname = usePathname();
  const [state, setState] = useState<ProgressState>("idle");

  useEffect(() => {
    let timer: number | undefined;
    function onClick(event: MouseEvent) {
      if (!leavesPage(event)) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setState("loading"), SHOW_DELAY_MS);
    }

    document.addEventListener("click", onClick, true);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("click", onClick, true);
      setState((current) => (current === "loading" ? "done" : current));
    };
  }, [pathname]);

  return (
    <div
      aria-hidden
      data-state={state}
      className="nav-progress"
      onTransitionEnd={(event) => {
        // The creep only ends when the page never came.
        if (state === "loading" && event.propertyName === "transform") {
          setState("done");
        }
        if (state === "done" && event.propertyName === "opacity") {
          setState("idle");
        }
      }}
    />
  );
}

function leavesPage(event: MouseEvent) {
  if (event.defaultPrevented) return false;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
    return false;
  }
  const target = event.target;
  if (!(target instanceof Element)) return false;
  const anchor = target.closest("a");
  if (!anchor || anchor.target === "_blank") return false;
  const href = anchor.getAttribute("href");
  if (!href || href.startsWith("#")) return false;
  const next = new URL(href, window.location.href);
  return (
    next.origin === window.location.origin &&
    next.pathname !== window.location.pathname
  );
}

type ProgressState = "idle" | "loading" | "done";
