"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { DocSummary, Space } from "@repo/api/todex";
import { cn } from "@repo/ui";

import {
  ClockIcon,
  DocsIcon,
  InboxIcon,
  KnowledgeIcon,
} from "@components/icons";
import { SpaceSwatch } from "@components/space-swatch";
import {
  ModuleSidebarFrame,
  useModuleSidebar,
} from "@components/module-sidebar";
import { ResizeHandle } from "@components/resize-handle";
import {
  clampPanelWidth,
  parseStoredPanelWidth,
  TASKS_SIDEBAR_DEFAULT_WIDTH,
  TASKS_SIDEBAR_MAX_WIDTH,
  TASKS_SIDEBAR_MIN_WIDTH,
} from "@/helpers/panel-layout";

import { useDocs } from "./docs-provider";
import { isTreeDoc } from "./tree-doc";

const WIDTH_STORAGE_KEY = "todex:docs-sidebar-width";

export function DocsModuleSidebar() {
  const pathname = usePathname() ?? "";
  const {
    state: { spaces, docs },
  } = useDocs();
  const inbox = spaces.find((space) => space.isInbox);
  const docCounts = countTreeDocs(docs);
  const inboxHref = inbox ? `/knowledge/space/${inbox.id}` : null;
  const { open: isOpen } = useModuleSidebar();
  const [width, setWidth] = useState(TASKS_SIDEBAR_DEFAULT_WIDTH);

  useEffect(() => {
    setWidth(readWidth());
  }, []);

  return (
    <ModuleSidebarFrame open={isOpen} width={width}>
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
          <SidebarLink
            href="/knowledge"
            label="Home"
            active={pathname === "/knowledge"}
            icon={<KnowledgeIcon size={16} />}
          />
          {inbox && inboxHref ? (
            <SidebarLink
              href={inboxHref}
              label="Inbox"
              active={pathname === inboxHref}
              icon={<InboxIcon size={16} />}
              count={docCounts.get(inbox.id) ?? 0}
            />
          ) : null}
          <SidebarLink
            href="/knowledge/recent"
            label="Recent"
            active={pathname === "/knowledge/recent"}
            icon={<ClockIcon size={16} />}
          />
          <SidebarLink
            href="/knowledge/templates"
            label="Templates"
            active={pathname === "/knowledge/templates"}
            icon={<DocsIcon size={16} />}
          />
        </section>
        <section className="w-full">
          <h2 className="mb-2 px-2 text-sm text-muted-foreground">Spaces</h2>
          {spaces
            .filter((space) => !space.isInbox)
            .map((space) => (
              <KnowledgeSpaceLink
                key={space.id}
                space={space}
                count={docCounts.get(space.id) ?? 0}
                active={pathname === `/knowledge/space/${space.id}`}
              />
            ))}
        </section>
      </div>
    </ModuleSidebarFrame>
  );
}

function KnowledgeSpaceLink({
  space,
  count,
  active,
}: {
  space: Space;
  count: number;
  active: boolean;
}) {
  return (
    <SidebarLink
      href={`/knowledge/space/${space.id}`}
      label={space.name}
      active={active}
      icon={<SpaceSwatch color={space.color} />}
      count={count}
    />
  );
}

function countTreeDocs(docs: DocSummary[]) {
  const counts = new Map<string, number>();
  for (const doc of docs) {
    if (!isTreeDoc(doc)) continue;
    counts.set(doc.spaceId, (counts.get(doc.spaceId) ?? 0) + 1);
  }
  return counts;
}

function SidebarLink({
  href,
  label,
  active,
  icon,
  count,
}: {
  href: string;
  label: string;
  active: boolean;
  icon?: ReactNode;
  count?: number;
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
      {count !== undefined ? (
        <span className="text-xs tabular-nums text-muted-foreground">
          {count}
        </span>
      ) : null}
    </Link>
  );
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
