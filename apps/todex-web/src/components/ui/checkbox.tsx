"use client";

import type { ComponentProps } from "react";
import { Checkbox as BaseCheckbox, cn } from "@repo/ui";

export function Checkbox({
  className,
  ...props
}: ComponentProps<typeof BaseCheckbox>) {
  return (
    <BaseCheckbox
      className={cn(
        "rounded-[5px] transition-[background-color,border-color,opacity,transform] duration-base ease-out-soft active:scale-90 border-[1.5px] border-[#535359] data-[state=checked]:border-[#8fe0a8] data-[state=checked]:bg-[#8fe0a8] data-[state=checked]:text-[#080808]",
        className,
      )}
      {...props}
    />
  );
}
