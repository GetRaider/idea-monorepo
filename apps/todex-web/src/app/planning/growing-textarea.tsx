import type { ComponentProps } from "react";
import { cn } from "@repo/ui";

/** A textarea as tall as its text: a hidden copy sizes the shared grid cell. */
export function GrowingTextarea({
  className,
  value,
  ...props
}: GrowingTextareaProps) {
  return (
    <div className={cn("grid min-w-0", className)}>
      <span
        aria-hidden
        className="invisible col-start-1 row-start-1 min-w-0 whitespace-pre-wrap [overflow-wrap:anywhere]"
      >
        {value || props.placeholder}{" "}
      </span>
      <textarea
        rows={1}
        value={value}
        className="col-start-1 row-start-1 min-w-0 resize-none overflow-hidden bg-transparent text-inherit outline-none [font:inherit] [letter-spacing:inherit] [overflow-wrap:anywhere] placeholder:text-[#5b5b62]"
        {...props}
      />
    </div>
  );
}

interface GrowingTextareaProps extends Omit<
  ComponentProps<"textarea">,
  "value" | "rows"
> {
  value: string;
}
