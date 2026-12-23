"use client";

import type { ComponentProps, ReactNode } from "react";
import { cn } from "@repo/ui";

import { PlusIcon } from "@components/icons";

/** A titled card of setting rows. */
export function SettingsGroup({ title, note, children }: SettingsGroupProps) {
  return (
    <section
      aria-label={title}
      className="rounded-2xl border border-[#1c1c1f] bg-[#0b0b0d] px-1.5 pb-1.5"
    >
      <h3 className="px-2.5 pb-2.5 pt-3.5 text-xs font-semibold uppercase tracking-[0.05em] text-muted-foreground">
        {title}
      </h3>
      <div className="divide-y divide-[#222226] rounded-xl border border-[#222226] bg-[#141416]">
        {children}
      </div>
      {note ? (
        <p className="px-2.5 pb-1 pt-2 text-xs text-[#6f6f76]">{note}</p>
      ) : null}
    </section>
  );
}

export function SettingsRow({
  icon,
  label,
  labelFor,
  description,
  children,
}: SettingsRowProps) {
  const Label = labelFor ? "label" : "span";

  return (
    <div className="flex min-h-14 flex-wrap items-center gap-x-5 gap-y-2 px-4 py-2.5">
      <div className="flex min-w-[200px] flex-1 flex-col gap-[3px]">
        <Label
          htmlFor={labelFor}
          className="flex min-w-0 items-center gap-2 text-[13.5px] font-medium [&>svg]:shrink-0 [&>svg]:text-muted-foreground"
        >
          {icon}
          <span className="min-w-0 break-words">{label}</span>
        </Label>
        {description ? (
          <span className="text-xs leading-[1.45] text-muted-foreground">
            {description}
          </span>
        ) : null}
      </div>
      {children ? (
        <div className="flex max-w-full items-center gap-2">{children}</div>
      ) : null}
    </div>
  );
}

/** The last row of a list that can grow. */
export function SettingsAddRow({
  children,
  ...props
}: ComponentProps<"button">) {
  return (
    <div className="px-4 py-2.5">
      <button
        type="button"
        className="inline-flex items-center gap-1.5 text-[13px] text-muted-foreground hover:text-foreground"
        {...props}
      >
        <PlusIcon size={14} />
        {children}
      </button>
    </div>
  );
}

export function SettingsMessage({ children }: { children: ReactNode }) {
  return (
    <p className="flex min-h-14 items-center px-4 text-[13px] text-[#6f6f76]">
      {children}
    </p>
  );
}

export function SettingsInput({
  className,
  ...props
}: ComponentProps<"input">) {
  return (
    <input
      className={cn(
        "h-[34px] w-[200px] max-w-full rounded-lg border border-[#26262b] bg-[#0b0b0d] px-2.5 text-[13px] outline-none focus:border-white/30 focus:ring-[3px] focus:ring-white/[0.07] disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}

export const settingsValueClassName = "text-[13px] text-muted-foreground";

interface SettingsGroupProps {
  title: string;
  note?: string;
  children: ReactNode;
}

interface SettingsRowProps {
  icon?: ReactNode;
  label: string;
  /** The id of the control the label belongs to. */
  labelFor?: string;
  description?: string;
  children?: ReactNode;
}
