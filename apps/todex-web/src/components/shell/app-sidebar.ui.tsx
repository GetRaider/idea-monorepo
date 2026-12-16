import type { ReactNode } from "react";
import Link from "next/link";
import { cn } from "@repo/ui";

export function SidebarLink({
  href,
  icon,
  label,
  active,
  nested = false,
}: SidebarLinkProps) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      draggable={false}
      className={cn(sidebarRowClassName(active), nested && "pl-6")}
    >
      <SidebarIcon>{icon}</SidebarIcon>
      <span className="min-w-0 flex-1 truncate">{label}</span>
    </Link>
  );
}

export function SidebarIcon({ children }: { children: ReactNode }) {
  return (
    <span className="flex size-4 shrink-0 items-center justify-center text-[#8d8d93] [[aria-current=page]_&]:text-white">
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
    "flex h-8 w-full min-w-0 items-center gap-2.5 rounded-[9px] px-2.5 text-left text-[13.5px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-white/30",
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
}
