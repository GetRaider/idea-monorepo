import type { ReactElement, ReactNode } from "react";
import Link from "next/link";
import { cn, Tooltip, TooltipContent, TooltipTrigger } from "@repo/ui";

import { useShell } from "./shell-provider";

export function SidebarLink({
  href,
  icon,
  label,
  active,
  nested = false,
  badge,
}: SidebarLinkProps) {
  return (
    <CollapsedTooltip label={label}>
      <Link
        href={href}
        aria-current={active ? "page" : undefined}
        draggable={false}
        className={cn(sidebarRowClassName(active), nested && "pl-6")}
      >
        <SidebarIcon>{icon}</SidebarIcon>
        <SidebarLabel>{label}</SidebarLabel>
        {badge}
      </Link>
    </CollapsedTooltip>
  );
}

export function SidebarBadge({
  count,
  description,
  emphasized = false,
}: SidebarBadgeProps) {
  return (
    <span
      className={cn(
        "ml-auto shrink-0 px-0.5 text-[11.5px] tabular-nums text-[#6f6f76] [[aria-current=page]_&]:text-[#a5a5ab]",
        emphasized &&
          "rounded-md bg-[#222226] px-1.5 leading-[18px] text-[#e6e6e9]",
        "group-data-[collapsed]/sidebar:absolute group-data-[collapsed]/sidebar:right-0.5 group-data-[collapsed]/sidebar:top-0.5 group-data-[collapsed]/sidebar:m-0 group-data-[collapsed]/sidebar:h-[15px] group-data-[collapsed]/sidebar:min-w-[15px] group-data-[collapsed]/sidebar:rounded-lg group-data-[collapsed]/sidebar:bg-[#26262a] group-data-[collapsed]/sidebar:px-[3px] group-data-[collapsed]/sidebar:text-center group-data-[collapsed]/sidebar:text-[9.5px] group-data-[collapsed]/sidebar:leading-[15px] group-data-[collapsed]/sidebar:text-[#d6d6da]",
      )}
    >
      {count}
      <span className="sr-only"> {description}</span>
    </span>
  );
}

export function CollapsedTooltip({
  label,
  children,
}: {
  label: string;
  children: ReactElement;
}) {
  const {
    state: { sidebarCollapsed },
  } = useShell();
  if (!sidebarCollapsed) return children;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side="right">{label}</TooltipContent>
    </Tooltip>
  );
}

export function SidebarIcon({ children }: { children: ReactNode }) {
  return (
    <span className="flex size-4 shrink-0 items-center justify-center text-[#8d8d93] [[aria-current=page]_&]:text-white">
      {children}
    </span>
  );
}

export function SidebarLabel({ children }: { children: ReactNode }) {
  return (
    <span className="min-w-0 flex-1 truncate group-data-[collapsed]/sidebar:sr-only">
      {children}
    </span>
  );
}

export function SidebarDivider() {
  return (
    <div aria-hidden className="mx-2.5 my-2.5 h-px shrink-0 bg-[#1f1f22]" />
  );
}

export function sidebarRowClassName(active: boolean) {
  return cn(
    "relative flex h-8 w-full min-w-0 items-center gap-2.5 rounded-[9px] px-2.5 text-left text-[13.5px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-white/30",
    "group-data-[collapsed]/sidebar:justify-center group-data-[collapsed]/sidebar:gap-0 group-data-[collapsed]/sidebar:px-0",
    active
      ? "bg-[linear-gradient(#1d1d21,#17171a)] text-white shadow-[inset_0_0_0_1px_#26262b,inset_0_1px_0_rgba(255,255,255,0.043)]"
      : "text-[#c4c4ca] hover:bg-white/[0.03] hover:text-white",
  );
}

interface SidebarLinkProps {
  href: string;
  icon: ReactNode;
  label: string;
  active: boolean;
  nested?: boolean;
  badge?: ReactNode;
}

interface SidebarBadgeProps {
  count: number;
  description: string;
  emphasized?: boolean;
}
