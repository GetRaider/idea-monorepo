"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@repo/ui";

import { OrbitIcon, RowsIcon, StatusDoneIcon } from "@components/icons";
import { ModuleSidebarFrame, useModuleSidebar } from "@components/module-sidebar";
import { ResizeHandle } from "@components/resize-handle";
import {
  clampPanelWidth,
  parseStoredPanelWidth,
  TASKS_SIDEBAR_DEFAULT_WIDTH,
  TASKS_SIDEBAR_MAX_WIDTH,
  TASKS_SIDEBAR_MIN_WIDTH,
} from "@/helpers/panel-layout";

const WIDTH_STORAGE_KEY = "todex:execution-sidebar-width";

const LINKS = [
  { href: "/execution", label: "Home", icon: OrbitIcon, exact: true },
  { href: "/execution/activity", label: "Activity", icon: RowsIcon, exact: false },
  { href: "/execution/history", label: "History", icon: StatusDoneIcon, exact: false },
] as const;

export function ExecutionSidebar() {
  const pathname = usePathname() ?? "";
  const { open } = useModuleSidebar();
  const [width, setWidth] = useState(TASKS_SIDEBAR_DEFAULT_WIDTH);

  useEffect(() => {
    setWidth(readWidth());
  }, []);

  return (
    <ModuleSidebarFrame open={open} width={width}>
      <ResizeHandle
        label="Resize sidebar"
        edge="trailing"
        width={width}
        min={TASKS_SIDEBAR_MIN_WIDTH}
        max={TASKS_SIDEBAR_MAX_WIDTH}
        onWidth={setWidth}
        onCommit={writeWidth}
      />
      <div className="flex min-h-0 flex-1 flex-col overflow-auto px-3 pb-3 pt-3">
        <section className="mb-4 w-full">
          <h2 className="mb-2 px-2 text-sm text-muted-foreground">Views</h2>
          {LINKS.map((link) => (
            <SidebarLink
              key={link.href}
              href={link.href}
              label={link.label}
              active={isActive(pathname, link.href, link.exact)}
              icon={<link.icon size={16} />}
            />
          ))}
        </section>
      </div>
    </ModuleSidebarFrame>
  );
}

function SidebarLink({
  href,
  label,
  active,
  icon,
}: {
  href: string;
  label: string;
  active: boolean;
  icon: ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-label={label}
      className={cn(
        "my-1 flex min-w-0 items-center gap-3 rounded-lg px-3 py-1.5 text-sm",
        active
          ? "bg-surface text-foreground"
          : "text-muted-foreground hover:bg-surface hover:text-foreground",
      )}
    >
      {icon}
      <span className="min-w-0 flex-1 truncate">{label}</span>
    </Link>
  );
}

function isActive(pathname: string, href: string, exact: boolean) {
  const normalized = pathname.replace(/\/+$/, "") || "/";
  if (exact) return normalized === href;
  return normalized === href || normalized.startsWith(`${href}/`);
}

function readWidth() {
  try {
    return parseStoredPanelWidth(
      localStorage.getItem(WIDTH_STORAGE_KEY),
      TASKS_SIDEBAR_DEFAULT_WIDTH,
      TASKS_SIDEBAR_MIN_WIDTH,
      TASKS_SIDEBAR_MAX_WIDTH,
    );
  } catch {
    return TASKS_SIDEBAR_DEFAULT_WIDTH;
  }
}

function writeWidth(width: number) {
  try {
    localStorage.setItem(
      WIDTH_STORAGE_KEY,
      String(
        clampPanelWidth(
          width,
          TASKS_SIDEBAR_MIN_WIDTH,
          TASKS_SIDEBAR_MAX_WIDTH,
        ),
      ),
    );
  } catch {
    /* private mode / quota */
  }
}
