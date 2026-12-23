import type { ComponentProps } from "react";
import { cn, Switch as BaseSwitch } from "@repo/ui";

export function Switch({
  className,
  ...props
}: ComponentProps<typeof BaseSwitch>) {
  return (
    <BaseSwitch
      className={cn(props.checked ? "bg-[#8fe0a8]" : "bg-[#2a2a2f]", className)}
      {...props}
    />
  );
}
