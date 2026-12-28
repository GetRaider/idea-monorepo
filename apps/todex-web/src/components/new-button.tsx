"use client";

import type { ComponentProps } from "react";
import { cn } from "@repo/ui";

import { Button } from "@components/ui";
import { NewIcon } from "./icons";

export function NewButton({
  size = "md",
  children,
  className,
  ...props
}: ComponentProps<typeof Button>) {
  return (
    <Button size={size} className={cn("primary-noise", className)} {...props}>
      <NewIcon size={16} />
      {children ?? "New"}
    </Button>
  );
}
