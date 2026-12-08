"use client";

import { useEffect, useState } from "react";

const LOADER_DELAY_MS = 150;

export function useSkeletonGate(loading: boolean) {
  const showSkeleton = useDelayedFlag(loading, LOADER_DELAY_MS);
  const [fadeIn, setFadeIn] = useState(false);

  useEffect(() => {
    if (showSkeleton) setFadeIn(true);
  }, [showSkeleton]);

  return {
    hold: loading && !showSkeleton,
    showSkeleton,
    contentClassName: fadeIn ? SKELETON_FADE_CLASS : undefined,
  };
}

function useDelayedFlag(active: boolean, delay: number) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!active) {
      setVisible(false);
      return;
    }
    const handle = window.setTimeout(() => setVisible(true), delay);
    return () => window.clearTimeout(handle);
  }, [active, delay]);

  return active && visible;
}

const SKELETON_FADE_CLASS = "animate-in fade-in duration-base";
