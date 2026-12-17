"use client";

import { Fragment, type CSSProperties } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@repo/ui";

import { useTasks } from "@/app/planning/tasks-provider";

import { AgentWidget } from "../agent-widget";
import { CreateMenu } from "../create-menu";
import { PlusIcon } from "../icons";
import { SearchButton } from "../platform-search";
import { SessionPill } from "./session-pill";
import { useShell } from "./shell-provider";
import { defaultCrumbs, type Crumb } from "./shell-routes";

export function TopBar() {
  const pathname = usePathname() ?? "";
  const {
    state: { pageCrumbs },
  } = useShell();
  const {
    state: { boards },
  } = useTasks();
  const crumbs = pageCrumbs ?? defaultCrumbs(pathname, boards);

  return (
    <header className="flex min-h-[51px] shrink-0 items-center gap-2.5 border-b border-[#1b1b1d] bg-[linear-gradient(rgba(255,255,255,0.02),transparent)] px-4 py-2.5 xl:px-8">
      <Breadcrumbs crumbs={crumbs} />
      <i aria-hidden className="mx-1.5 h-[22px] w-px shrink-0 bg-[#2a2a2f]" />
      <button
        type="button"
        aria-label="New tab"
        className="grid size-[30px] shrink-0 place-items-center rounded-[9px] border border-[#232327] text-[#a5a5ab] transition-colors hover:border-[#34343a] hover:text-white"
      >
        <PlusIcon size={14} />
      </button>
      <div className="min-w-0 flex-1" />
      <div className="flex shrink-0 items-center gap-1">
        <SessionPill />
        <SearchButton />
        <AgentWidget />
        <CreateMenu />
      </div>
    </header>
  );
}

function Breadcrumbs({ crumbs }: { crumbs: Crumb[] }) {
  return (
    <nav
      aria-label="Breadcrumbs"
      className="flex min-w-0 shrink items-center gap-1.5 text-[13px] text-[#8d8d93]"
    >
      {crumbs.map((crumb, index) => (
        <Fragment key={`${index}:${crumb.label}`}>
          {index > 0 ? (
            <span aria-hidden className="text-[#5b5b62]">
              /
            </span>
          ) : null}
          <CrumbItem crumb={crumb} last={index === crumbs.length - 1} />
        </Fragment>
      ))}
    </nav>
  );
}

function CrumbItem({ crumb, last }: { crumb: Crumb; last: boolean }) {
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
      className="flex min-w-0 items-center gap-1.5 rounded-sm transition-colors hover:text-white"
    >
      {dot}
      <span className="truncate">{crumb.label}</span>
    </Link>
  );
}
