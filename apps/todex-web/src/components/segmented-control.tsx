import type { ReactNode } from "react";
import { cn } from "@repo/ui";

export function SegmentedControl<Value extends string>({
  label,
  options,
  value,
  onChange,
  disabled = false,
  className,
}: SegmentedControlProps<Value>) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn(segmentedGroupClassName, className)}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          disabled={disabled || option.disabled}
          onClick={() => onChange(option.value)}
          className={cn(
            segmentClassName,
            option.value === value && activeSegmentClassName,
          )}
        >
          {option.icon}
          {option.label}
        </button>
      ))}
    </div>
  );
}

export const segmentedGroupClassName =
  "inline-flex shrink-0 gap-0.5 rounded-[10px] border border-[#222226] bg-[#09090b] p-[3px] shadow-[inset_0_1px_2px_rgba(0,0,0,0.45)]";

export const segmentClassName =
  "inline-flex h-[26px] flex-1 items-center justify-center gap-1.5 rounded-[7px] px-[11px] text-[12.5px] font-medium text-[#8d8d93] outline-none transition-colors hover:text-white focus-visible:ring-2 focus-visible:ring-white/30 disabled:pointer-events-none disabled:opacity-50";

export const activeSegmentClassName =
  "bg-[linear-gradient(180deg,#2a2a2f,#1f1f23)] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_0_0_1px_#34343a,0_2px_6px_rgba(0,0,0,0.5)]";

interface SegmentedControlProps<Value extends string> {
  label: string;
  options: {
    value: Value;
    label: string;
    icon?: ReactNode;
    disabled?: boolean;
  }[];
  value: Value;
  onChange: (value: Value) => void;
  disabled?: boolean;
  className?: string;
}
