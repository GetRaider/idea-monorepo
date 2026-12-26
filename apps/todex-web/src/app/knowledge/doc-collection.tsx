import { cn } from "@repo/ui";

import { pageCanvasClassName } from "@/components/shell";

export function docsSectionClassName() {
  return cn(
    "flex min-h-0 min-w-0 flex-1 flex-col overflow-auto",
    pageCanvasClassName,
  );
}
