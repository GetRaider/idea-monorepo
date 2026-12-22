"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

const CalendarGrid = dynamic(
  () => import("../../calendar-grid").then((module) => module.CalendarGrid),
  { ssr: false },
);

export default function CalendarEventPage() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);
  if (!mounted) return null;
  return <CalendarGrid />;
}
