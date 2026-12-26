"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import type { StartPage } from "@repo/api/todex";

import { useUserPreferences } from "./settings/use-calendar-enabled";

/** Opens the page the account starts on. */
export default function HomePage() {
  const router = useRouter();
  const { data, isPending } = useUserPreferences();
  const startPage = data?.startPage;

  useEffect(() => {
    if (!isPending) router.replace(START_PAGE_HREF[startPage ?? "overview"]);
  }, [isPending, router, startPage]);

  return null;
}

const START_PAGE_HREF: Record<StartPage, string> = {
  overview: "/overview",
  execution: "/execution",
  calendar: "/calendar",
};
