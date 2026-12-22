"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@repo/ui";

export function SectionTabs({ label, tabs, className }: SectionTabsProps) {
  const pathname = usePathname() ?? "";

  return (
    <nav
      aria-label={label}
      className={cn(
        "flex items-center gap-6 border-b border-white/[0.06]",
        className,
      )}
    >
      {tabs.map((tab) => {
        const active = tab.active ?? pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative -mb-px flex h-9 items-center gap-1.5 text-sm transition-colors",
              active
                ? "text-foreground after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:rounded-full after:bg-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {tab.label}
            {tab.indicator}
            {tab.count != null ? (
              <span className="text-xs tabular-nums text-[#6f6f76]">
                {tab.count}
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}

export interface SectionTab {
  href: string;
  label: string;
  count?: number;
  indicator?: ReactNode;
  /** Overrides the exact path match, for tabs that own nested routes. */
  active?: boolean;
}

interface SectionTabsProps {
  label: string;
  tabs: SectionTab[];
  className?: string;
}
