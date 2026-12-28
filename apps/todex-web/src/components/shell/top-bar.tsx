"use client";

import { Fragment, type CSSProperties } from "react";
import Link from "next/link";
import { cn } from "@repo/ui";

import { AgentWidget } from "../agent-widget";
import { CreateMenu } from "../create-menu";
import { SearchButton } from "../platform-search";
import { NewTabButton } from "./new-tab-button";
import { SessionPill } from "./session-pill";
import { useShell } from "./shell-provider";
import type { Crumb } from "./shell-routes";
import { TabStrip } from "./tab-strip";

export function TopBar() {
  const {
    state: { crumbs, tabs },
  } = useShell();
  const hasTabs = tabs.length > 0;

  return (
    <header className="flex min-h-[51px] shrink-0 items-center gap-2.5 border-b border-[#1b1b1d] bg-[linear-gradient(rgba(255,255,255,0.02),transparent)] px-4 py-2.5 xl:px-8">
      <Breadcrumbs crumbs={crumbs} hasTabs={hasTabs} />
      <TopBarDivider />
      {hasTabs ? (
        <>
          <TabStrip />
          <TopBarDivider />
        </>
      ) : (
        <>
          <NewTabButton />
          <div className="min-w-0 flex-1" />
        </>
      )}
      <div className="flex shrink-0 items-center gap-1">
        <SessionPill />
        <SearchButton compact={hasTabs} />
        <AgentWidget />
        <CreateMenu />
      </div>
    </header>
  );
}

function TopBarDivider() {
  return (
    <i aria-hidden className="mx-1.5 h-[22px] w-px shrink-0 bg-[#2a2a2f]" />
  );
}

function Breadcrumbs({
  crumbs,
  hasTabs,
}: {
  crumbs: Crumb[];
  hasTabs: boolean;
}) {
  return (
    <nav
      aria-label="Breadcrumbs"
      className={cn(
        "flex min-w-0 shrink-0 items-center gap-1.5 overflow-hidden whitespace-nowrap text-[13px] text-[#8d8d93]",
        hasTabs ? "max-w-[30%]" : "max-w-[38%]",
      )}
    >
      {crumbs.map((crumb, index) => (
        <Fragment key={`${index}:${crumb.label}`}>
          {index > 0 ? (
            <span aria-hidden className="text-[#5b5b62]">
              /
            </span>
          ) : null}
          <CrumbItem
            crumb={crumb}
            last={index === crumbs.length - 1}
            // Deep paths shorten task names, not the Space and its section.
            className={index < 2 ? "lg:max-w-32 lg:shrink-0" : undefined}
          />
        </Fragment>
      ))}
    </nav>
  );
}

function CrumbItem({
  crumb,
  last,
  className,
}: {
  crumb: Crumb;
  last: boolean;
  className?: string;
}) {
  const dot = crumb.spaceColor ? (
    <span
      aria-hidden
      className="size-2 shrink-0 rounded-full bg-[var(--space-color)]"
      style={{ "--space-color": crumb.spaceColor } as CSSProperties}
    />
  ) : null;
  if (last || !crumb.href) {
    return (
      <span
        aria-current={last ? "page" : undefined}
        className={cn(
          "flex min-w-0 items-center gap-1.5",
          last && "font-medium text-[#dedee2]",
        )}
      >
        {dot}
        <span className="truncate">{crumb.label}</span>
      </span>
    );
  }
  return (
    <Link
      href={crumb.href}
      className={cn(
        "flex min-w-0 items-center gap-1.5 rounded-sm transition-colors hover:text-white",
        className,
      )}
    >
      {dot}
      <span className="truncate">{crumb.label}</span>
    </Link>
  );
}
