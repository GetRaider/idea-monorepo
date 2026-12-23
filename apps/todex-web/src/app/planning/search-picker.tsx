"use client";

import { useState, type ReactNode } from "react";
import { Popover, PopoverTrigger, cn } from "@repo/ui";

import { SearchIcon } from "@components/icons";
import { EmptyState } from "@components/empty-state";
import { PopoverContent } from "@components/ui";

/** A button that opens a searchable list; choosing an item closes it. */
export function SearchPicker({
  trigger,
  hint,
  placeholder,
  emptyLabel,
  items,
  header,
  onOpenChange,
  onSelect,
}: SearchPickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const needle = query.trim().toLowerCase();
  const visible = items
    .filter((item) =>
      `${item.label} ${item.detail ?? ""}`.toLowerCase().includes(needle),
    )
    .slice(0, MAX_ITEMS);

  function changeOpen(next: boolean) {
    setOpen(next);
    onOpenChange?.(next);
    setQuery("");
    setActiveIndex(0);
  }

  function choose(id: string) {
    changeOpen(false);
    onSelect(id);
  }

  return (
    <Popover open={open} onOpenChange={changeOpen}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent align="end" collisionPadding={12} className="w-80">
        <p className="px-2 pb-1.5 pt-1 text-xs text-muted-foreground">{hint}</p>
        {header}
        <input
          autoFocus
          aria-label={placeholder}
          placeholder={placeholder}
          value={query}
          className="mb-1 h-8 w-full rounded-lg border border-[#2a2a2f] bg-[#0b0b0d] px-2.5 text-[13px] outline-none placeholder:text-[#5b5b62]"
          onChange={(event) => {
            setQuery(event.target.value);
            setActiveIndex(0);
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault();
              const step = event.key === "ArrowDown" ? 1 : -1;
              setActiveIndex((current) =>
                Math.min(Math.max(current + step, 0), visible.length - 1),
              );
            }
            const active = visible[activeIndex];
            if (event.key === "Enter" && active) {
              event.preventDefault();
              choose(active.id);
            }
          }}
        />
        <div className="flex max-h-64 flex-col overflow-y-auto">
          {visible.map((item, index) => (
            <button
              key={item.id}
              type="button"
              className={cn(
                "flex min-h-8 items-center gap-2 rounded-md px-2 text-left text-[13px]",
                index === activeIndex && "bg-accent",
              )}
              onPointerMove={() => setActiveIndex(index)}
              onClick={() => choose(item.id)}
            >
              {item.mark}
              <span className="min-w-0 flex-1 truncate">{item.label}</span>
              {item.detail ? (
                <span className="shrink-0 text-xs text-[#6f6f76]">
                  {item.detail}
                </span>
              ) : null}
            </button>
          ))}
          {visible.length === 0 ? (
            <EmptyState
              size="sm"
              icon={SearchIcon}
              title={items.length === 0 ? emptyLabel : "Nothing matches"}
            />
          ) : null}
        </div>
      </PopoverContent>
    </Popover>
  );
}

const MAX_ITEMS = 50;

interface SearchPickerProps {
  trigger: ReactNode;
  hint: string;
  placeholder: string;
  emptyLabel: string;
  items: SearchPickerItem[];
  /** Controls between the hint and the search field. */
  header?: ReactNode;
  onOpenChange?: (open: boolean) => void;
  onSelect: (id: string) => void;
}

export interface SearchPickerItem {
  id: string;
  label: string;
  detail?: string;
  mark?: ReactNode;
}
