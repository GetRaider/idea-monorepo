import Link from "next/link";

export function OverviewCardHeader({
  title,
  count,
  href,
  linkLabel,
}: OverviewCardHeaderProps) {
  return (
    <>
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
  title: string;
  /** null until it is known. */
  count: number | null;
  href: string;
  linkLabel: string;
}
