"use client";

import type { ReactNode } from "react";

import {
  MenuCheck,
  MenuCheckBox,
  menuItemClassName,
  menuLabelClassName,
  menuSeparatorClassName,
} from "@components/ui";

export function MenuOption({ label, selected, onSelect }: MenuOptionProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={menuItemClassName}
      onClick={onSelect}
    >
      {label}
      {selected ? <MenuCheck /> : null}
    </button>
  );
}

/** One of several choices that add up. */
export function MenuCheckOption({
  checked,
  onToggle,
  children,
}: MenuCheckOptionProps) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      className={menuItemClassName}
      onClick={onToggle}
    >
      <MenuCheckBox checked={checked} />
      {children}
    </button>
  );
}

export function MenuDateField({ label, value, onChange }: MenuDateFieldProps) {
  return (
    <label className="flex h-9 items-center gap-2 px-[9px] text-[13px] text-[#8d8d93]">
      {label}
      <input
        type="date"
        className="ml-auto h-7 rounded-md border border-[#26262b] bg-[#0b0b0d] px-2 text-[13px] text-[#dedee2] outline-none [color-scheme:dark] focus-visible:border-white/35"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

export function MenuTitle({ children }: { children: string }) {
  return <p className={menuLabelClassName}>{children}</p>;
}

export function MenuSeparator() {
  return <div className={menuSeparatorClassName} />;
}

interface MenuOptionProps {
  label: string;
  selected: boolean;
  onSelect: () => void;
}

interface MenuCheckOptionProps {
  checked: boolean;
  onToggle: () => void;
  children: ReactNode;
}

interface MenuDateFieldProps {
  label: string;
  /** `YYYY-MM-DD`, or empty. */
  value: string;
  onChange: (value: string) => void;
}
