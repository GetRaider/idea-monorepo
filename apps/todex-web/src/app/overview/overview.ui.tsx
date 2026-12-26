import type { ComponentType } from "react";
import Link from "next/link";

export function OverviewCardHeader({
  icon: Icon,
  title,
  count,
  href,
  linkLabel,
}: OverviewCardHeaderProps) {
  return (
    <>
      <Icon size={15} className="mr-2 shrink-0 text-[#8d8d93]" />
      <h2 className="text-[15px] font-semibold leading-none">{title}</h2>
      {count === null ? null : (
        <span className="ml-2 text-[13px] tabular-nums text-[#6f6f76]">
          {count}
        </span>
      )}
      <Link href={href} className={`${overviewLinkClassName} ml-auto`}>
        {linkLabel}
      </Link>
    </>
  );
}

export const overviewLinkClassName =
  "text-[12.5px] text-foreground underline decoration-white/25 underline-offset-4 hover:decoration-white";

interface OverviewCardHeaderProps {
  icon: ComponentType<{ size?: number; className?: string }>;
  title: string;
  /** null until it is known. */
  count: number | null;
  href: string;
  linkLabel: string;
}
