"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

const loadGrid = () =>
  import("./calendar-grid").then((module) => module.CalendarGrid);
// Starts the download with the page, not after its first render.
if (typeof window !== "undefined") void loadGrid().catch(() => undefined);

const CalendarGrid = dynamic(loadGrid, { ssr: false });

export default function CalendarPage() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);
  if (!mounted) return null;
  return <CalendarGrid />;
}
