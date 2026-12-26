"use client";

import type { ReactElement } from "react";
import { useRouter } from "next/navigation";
import { ContextMenu, ContextMenuTrigger } from "@repo/ui";

import { ContextMenuContent, ContextMenuItem } from "@components/ui";
import { useShell } from "./shell-provider";
import type { TabTarget } from "./shell-tabs";

/** Right-click menu with Open / Open in a new tab for anything that opens a page. */
export function OpenMenu({
  target,
  children,
}: {
  target: TabTarget;
  children: ReactElement;
}) {
  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>{children}</ContextMenuTrigger>
      <ContextMenuContent className="w-52">
        <OpenMenuItems target={target} />
      </ContextMenuContent>
    </ContextMenu>
  );
}

export function OpenMenuItems({ target }: { target: TabTarget }) {
  const router = useRouter();
  const {
    actions: { openInNewTab },
  } = useShell();
  return (
    <>
      <ContextMenuItem onSelect={() => router.push(target.href)}>
        Open
      </ContextMenuItem>
      <ContextMenuItem
        onSelect={() => openInNewTab(target, { activate: false })}
      >
        Open in a new tab
      </ContextMenuItem>
    </>
  );
}
