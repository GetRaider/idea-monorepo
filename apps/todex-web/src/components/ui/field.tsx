import type { ComponentProps, ReactNode } from "react";
import { cn } from "@repo/ui";

/** A label over a control, with an optional note under it. */
export function Field({
  label,
  htmlFor,
  note,
  className,
  children,
}: FieldProps) {
  const labelClassName = "text-xs font-medium text-[#8d8d93]";
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      {htmlFor ? (
        <label htmlFor={htmlFor} className={labelClassName}>
          {label}
        </label>
      ) : (
        <span className={labelClassName}>{label}</span>
      )}
      {children}
      {note ? (
        <p className="text-[11.5px] leading-normal text-[#6f6f76]">{note}</p>
      ) : null}
    </div>
  );
}

export function TextField({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn(fieldClassName, className)} {...props} />;
}

/** The big name at the top of a create dialog. */
export function TitleField({ className, ...props }: ComponentProps<"input">) {
  return (
    <input
      autoFocus
      className={cn(
        "w-full min-w-0 bg-transparent text-lg font-semibold outline-none placeholder:text-[#5b5b62]",
        className,
      )}
      {...props}
    />
  );
}

export const fieldClassName =
  "h-[34px] min-w-0 rounded-lg border border-[#26262b] bg-[#0b0b0d] px-2.5 text-[13px] text-[#dedee2] shadow-none outline-none [color-scheme:dark] placeholder:text-[#5b5b62] focus-visible:border-white/35 focus-visible:shadow-[0_0_0_3px_rgba(255,255,255,0.07)] disabled:opacity-50 aria-[invalid=true]:border-destructive";

interface FieldProps {
  label: ReactNode;
  /** The control the label belongs to, when it is not wrapped in one. */
  htmlFor?: string;
  note?: ReactNode;
  className?: string;
  children: ReactNode;
}
