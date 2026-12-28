"use client";

import type { ComponentProps, ReactNode } from "react";
import { cn, PopoverContent as BasePopoverContent } from "@repo/ui";

import { menuFrameClassName, MenuShell } from "./menu-shell";

export function PopoverContent({
  title,
  footer,
  className,
  bodyClassName,
  children,
  ...props
}: PopoverContentProps) {
  return (
    <BasePopoverContent
      className={cn(
        menuFrameClassName(title !== undefined),
        "z-[6000] max-h-[var(--radix-popover-content-available-height)]",
        className,
      )}
      {...props}
    >
      <MenuShell title={title} footer={footer} className={bodyClassName}>
        {children}
      </MenuShell>
    </BasePopoverContent>
  );
}

interface PopoverContentProps extends Omit<
  ComponentProps<typeof BasePopoverContent>,
  "title"
> {
  title?: ReactNode;
  footer?: ReactNode;
  /** Classes of the inner card. */
  bodyClassName?: string;
}
