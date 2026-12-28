import type { ComponentType, ReactNode } from "react";
import { cn } from "@repo/ui";

/** An icon, what is missing and how to get it, in the middle of the space it stands in for. */
export function EmptyState({
  icon: Icon,
  title,
  text,
  size = "md",
  className,
  children,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex min-h-0 flex-1 flex-col items-center justify-center px-6 text-center",
        size === "lg" ? "h-full py-16" : size === "md" ? "py-10" : "py-6",
        className,
      )}
    >
      <Icon
        size={size === "sm" ? 18 : 22}
        className={cn("text-[#6f6f76]", size === "sm" ? "mb-2" : "mb-3")}
      />
      <p
        className={cn(
          "font-semibold text-[#dedee2]",
          size === "sm" ? "text-[13px]" : "text-sm",
        )}
      >
        {title}
      </p>
      {text ? (
        <p
          className={cn(
            "max-w-[320px] leading-relaxed text-[#8d8d93]",
            size === "sm" ? "mt-1 text-xs" : "mt-1.5 text-[13px]",
          )}
        >
          {text}
        </p>
      ) : null}
      {children ? (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          {children}
        </div>
      ) : null}
    </div>
  );
}

/** An empty state that stands where a page's cards would. */
export function EmptyCard(props: EmptyStateProps) {
  return (
    <div className="rounded-2xl border border-[#1c1c1f] bg-[#0b0b0d] p-1.5">
      <div className="rounded-[10px] border border-[#222226] bg-[#141416]">
        <EmptyState size="lg" {...props} />
      </div>
    </div>
  );
}

interface EmptyStateProps {
  icon: ComponentType<{ size?: number; className?: string }>;
  title: string;
  text?: ReactNode;
  size?: "sm" | "md" | "lg";
  className?: string;
  /** Actions. */
  children?: ReactNode;
}
