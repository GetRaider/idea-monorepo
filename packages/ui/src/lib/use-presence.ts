"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export function usePresence({ onExited, exitMs }: UsePresenceOptions) {
  const [state, setState] = useState<PresenceState>("open");
  const elementRef = useRef<HTMLElement | null>(null);
  const onExitedRef = useRef(onExited);
  const exitedRef = useRef(false);
  onExitedRef.current = onExited;

  const finish = useCallback(() => {
    if (exitedRef.current) return;
    exitedRef.current = true;
    onExitedRef.current();
  }, []);

  const requestClose = useCallback(() => {
    setState((current) => (current === "closed" ? current : "closed"));
  }, []);

  useEffect(() => {
    if (state !== "closed") return;

    const element = elementRef.current;
    const timeoutId = window.setTimeout(finish, exitMs + 50);

    if (element && !hasRunningAnimation(element)) {
      window.clearTimeout(timeoutId);
      finish();
      return;
    }

    const onAnimationEnd = (event: AnimationEvent) => {
      if (event.target !== element) return;
      finish();
    };

    element?.addEventListener("animationend", onAnimationEnd);

    return () => {
      window.clearTimeout(timeoutId);
      element?.removeEventListener("animationend", onAnimationEnd);
    };
  }, [exitMs, finish, state]);

  const ref = useCallback((node: HTMLElement | null) => {
    elementRef.current = node;
  }, []);

  return { state, requestClose, ref };
}

function hasRunningAnimation(element: HTMLElement) {
  const animationName = window.getComputedStyle(element).animationName;
  return animationName.split(",").some((name) => {
    const trimmed = name.trim().replaceAll('"', "");
    return trimmed.length > 0 && trimmed !== "none";
  });
}

interface UsePresenceOptions {
  onExited: () => void;
  exitMs: number;
}

type PresenceState = "open" | "closed";
