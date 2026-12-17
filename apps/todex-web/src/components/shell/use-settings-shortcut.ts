"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export function useSettingsShortcut() {
  const router = useRouter();

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "," || !event.metaKey) return;
      if (event.shiftKey || event.altKey || event.repeat) return;
      event.preventDefault();
      router.push("/settings");
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [router]);
}
