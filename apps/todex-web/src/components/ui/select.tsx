"use client";

import type { ComponentProps } from "react";
import {
  cn,
  SelectContent as BaseSelectContent,
  SelectItem as BaseSelectItem,
  SelectTrigger as BaseSelectTrigger,
} from "@repo/ui";

import { fieldClassName } from "./field";

export function SelectTrigger({
  className,
  ...props
}: ComponentProps<typeof BaseSelectTrigger>) {
  return (
    <BaseSelectTrigger
      className={cn(
        fieldClassName,
        "w-full gap-2 py-0 focus:border-white/35 focus:ring-0",
        className,
      )}
      {...props}
    />
  );
}

/** Radix measures the list, so the frame of the two-layer popup is drawn as a shadow. */
export function SelectContent({
  className,
  ...props
}: ComponentProps<typeof BaseSelectContent>) {
  return (
    <BaseSelectContent
      className={cn(
        "z-[6000] rounded-[9px] border-[#222226] bg-[#141416] text-[#dedee2] shadow-[0_0_0_4px_#0b0b0d,0_0_0_5px_#232327,0_18px_50px_rgba(0,0,0,0.73)]",
        className,
      )}
      sideOffset={6}
      {...props}
    />
  );
}

export function SelectItem({
  className,
  ...props
}: ComponentProps<typeof BaseSelectItem>) {
  return (
    <BaseSelectItem
      className={cn(
        "min-h-8 rounded-md pl-[9px] text-[13px] focus:bg-[#202023] [&_[data-state=checked]]:text-[#8fe0a8]",
        className,
      )}
      {...props}
    />
  );
}
