"use client";

export function MenuOption({ label, selected, onSelect }: MenuOptionProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className="flex h-8 w-full items-center rounded-md px-2 text-left text-sm outline-none hover:bg-accent focus-visible:bg-accent"
      onClick={onSelect}
    >
      {label}
      {selected ? (
        <span aria-hidden className="ml-auto text-[#8fe0a8]">
          ✓
        </span>
      ) : null}
    </button>
  );
}

export function MenuDateField({ label, value, onChange }: MenuDateFieldProps) {
  return (
    <label className="flex h-9 items-center gap-2 px-2 text-sm text-muted-foreground">
      {label}
      <input
        type="date"
        className="ml-auto h-7 rounded-md border border-border bg-transparent px-2 text-sm text-foreground outline-none [color-scheme:dark] focus-visible:ring-2 focus-visible:ring-white/30"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

export function MenuTitle({ children }: { children: string }) {
  return (
    <p className="px-2 pb-1 pt-1.5 text-xs text-muted-foreground">{children}</p>
  );
}

export function MenuSeparator() {
  return <div className="-mx-1 my-1 h-px bg-border" />;
}

interface MenuOptionProps {
  label: string;
  selected: boolean;
  onSelect: () => void;
}

interface MenuDateFieldProps {
  label: string;
  /** `YYYY-MM-DD`, or empty. */
  value: string;
  onChange: (value: string) => void;
}
