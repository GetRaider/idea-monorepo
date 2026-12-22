import type { ReactNode } from "react";
import { cn } from "@repo/ui";

/** 20px above the title row comes from `pageCanvasClassName`; 16px between rows; 24px before content. */
export function PageHeader({
  title,
  titleAside,
  actions,
  children,
  className,
}: PageHeaderProps) {
  return (
    <header className={cn("mb-6 flex shrink-0 flex-col gap-4", className)}>
      <div className="flex min-w-0 items-center justify-between gap-3">
        {titleAside ? (
          <div className="flex min-w-0 items-center gap-1">
            <h1 className={pageTitleClassName}>{title}</h1>
            <div className="-my-[5px] shrink-0">{titleAside}</div>
          </div>
        ) : (
          <h1 className={pageTitleClassName}>{title}</h1>
        )}
        {actions ? (
          <div className="-my-[5px] flex shrink-0 items-center gap-2">
            {actions}
          </div>
        ) : null}
      </div>
      {children}
    </header>
  );
}

export const pageCanvasClassName = "px-4 pb-8 pt-5 xl:px-8";

export const pageTitleClassName =
  "-mb-[3.64px] min-w-0 truncate bg-[linear-gradient(#fff_25%,#a3a3ac_115%)] bg-clip-text pb-[3.64px] text-[26px] font-bold leading-[0.87] tracking-[-0.022em] text-transparent";

interface PageHeaderProps {
  title: ReactNode;
  /** Sits right after the title, outside the heading. */
  titleAside?: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
  className?: string;
}
