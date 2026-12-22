import type { ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "@repo/ui";

/** A card of the side column, framed like the grid. */
export function SideCard({ label, className, children }: SideCardProps) {
  return (
    <section
      aria-label={label}
      className={cn(
        "m-1.5 flex flex-col rounded-xl border border-[#222226] bg-[#141416] shadow-[0_0_0_5px_#0b0b0d,0_0_0_6px_#1c1c1f]",
        className,
      )}
    >
      {children}
    </section>
  );
}

export function SideCardHeader({
  children,
  closeLabel,
  onClose,
}: SideCardHeaderProps) {
  return (
    <div className="flex min-h-11 shrink-0 items-center justify-between gap-2 border-b border-[#1f1f22] pl-3.5 pr-2.5">
      {children}
      <button
        type="button"
        aria-label={closeLabel}
        title={closeLabel}
        className={sideIconButtonClassName}
        onClick={onClose}
      >
        <X size={14} aria-hidden />
      </button>
    </div>
  );
}

export function SideCardHint({ children }: { children: ReactNode }) {
  return (
    <div className="flex shrink-0 items-center justify-between gap-2 border-t border-[#1f1f22] px-3.5 py-2.5 text-[11.5px] text-[#76767d]">
      {children}
    </div>
  );
}

export const sideIconButtonClassName =
  "grid size-6 shrink-0 place-items-center rounded-md text-[#8d8d93] outline-none hover:bg-[#1f1f23] hover:text-foreground focus-visible:ring-2 focus-visible:ring-white/30";

interface SideCardProps {
  label: string;
  className?: string;
  children: ReactNode;
}

interface SideCardHeaderProps {
  children: ReactNode;
  closeLabel: string;
  onClose: () => void;
}
