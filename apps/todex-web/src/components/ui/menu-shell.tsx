import type { ReactNode } from "react";
import { cn } from "@repo/ui";

/** Every popup has two layers: a dark frame with an optional title, and a card inside it. */
export function MenuShell({
  title,
  footer,
  className,
  children,
}: MenuShellProps) {
  return (
    <>
      {title ? (
        <div className="flex min-h-9 shrink-0 items-center gap-2 px-2.5 text-xs text-[#8d8d93]">
          {title}
        </div>
      ) : null}
      <div
        className={cn(
          "min-h-0 flex-1 overflow-y-auto overflow-x-hidden rounded-[9px] border border-[#222226] bg-[#141416] p-1",
          className,
        )}
      >
        {children}
      </div>
      {footer ? <div className="shrink-0 px-0.5 pt-1.5">{footer}</div> : null}
    </>
  );
}

export function menuFrameClassName(hasTitle: boolean) {
  return cn(
    "flex flex-col overflow-hidden rounded-[14px] border border-[#232327] bg-[#0b0b0d] p-[5px] text-[#dedee2] shadow-[0_18px_50px_rgba(0,0,0,0.73),0_0_0_1px_rgba(0,0,0,0.25)]",
    hasTitle && "pt-0",
  );
}

export const menuItemClassName =
  "flex min-h-8 w-full cursor-default select-none items-center gap-[9px] rounded-md px-[9px] py-1 text-left text-[13px] text-[#dedee2] outline-none transition-colors hover:bg-[#202023] focus:bg-[#202023] focus:text-[#dedee2] data-[state=open]:bg-[#202023] [&>svg]:size-[15px] [&>svg]:shrink-0 [&>svg]:text-[#8d8d93]";

export const menuDangerClassName =
  "text-[#f08a84] focus:text-[#f08a84] [&>svg]:text-[#f08a84]";

export const menuLabelClassName =
  "px-[9px] pb-1 pt-2 text-[11.5px] font-normal text-[#6f6f76]";

export const menuSeparatorClassName = "mx-1.5 my-1 h-px bg-white/[0.05]";

/** A mark for one choice out of many. */
export function MenuCheck() {
  return (
    <span aria-hidden className="ml-auto pl-2 text-[#8fe0a8]">
      ✓
    </span>
  );
}

/** A box for choices that add up. */
export function MenuCheckBox({ checked }: { checked: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-grid size-4 shrink-0 place-items-center rounded-[5px] border-[1.5px] border-[#535359] text-[10px] leading-none text-[#080808]",
        checked && "border-[#8fe0a8] bg-[#8fe0a8]",
      )}
    >
      {checked ? "✓" : null}
    </span>
  );
}

export interface MenuShellProps {
  title?: ReactNode;
  footer?: ReactNode;
  /** Classes of the inner card. */
  className?: string;
  children: ReactNode;
}
