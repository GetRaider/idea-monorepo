"use client";

import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import {
  Calendar,
  Popover,
  PopoverContent,
  PopoverTrigger,
  cn,
} from "@repo/ui";
import type {
  DocDatabaseCellValue,
  DocDatabaseProperty,
} from "@repo/api/todex";

export function DocDatabaseCellEditor({
  value,
  property,
  disabled,
  onSave,
  onCreateOption,
}: {
  value: DocDatabaseCellValue;
  property: DocDatabaseProperty;
  disabled: boolean;
  onSave: (value: DocDatabaseCellValue) => void;
  onCreateOption: (option: string) => Promise<void>;
}) {
  if (property.type === "checkbox") {
    return (
      <input
        type="checkbox"
        aria-label={property.name}
        className="ml-3 size-4 accent-white"
        checked={value === true}
        disabled={disabled}
        onChange={(event) => onSave(event.target.checked)}
      />
    );
  }
  if (property.type === "select" || property.type === "multi_select") {
    return (
      <OptionCell
        value={value}
        property={property}
        disabled={disabled}
        onSave={onSave}
        onCreateOption={onCreateOption}
      />
    );
  }
  if (property.type === "date") {
    return (
      <DateCell
        value={value}
        property={property}
        disabled={disabled}
        onSave={onSave}
      />
    );
  }
  return (
    <TextCell
      value={value}
      property={property}
      disabled={disabled}
      onSave={onSave}
    />
  );
}

function TextCell({
  value,
  property,
  disabled,
  onSave,
}: {
  value: DocDatabaseCellValue;
  property: DocDatabaseProperty;
  disabled: boolean;
  onSave: (value: DocDatabaseCellValue) => void;
}) {
  const [draft, setDraft] = useState(toText(value));
  const before = useRef(value);
  useEffect(() => {
    before.current = value;
    setDraft(toText(value));
  }, [value]);
  const type = inputType(property.type);

  function commit() {
    const trimmed = draft.trim();
    let next: DocDatabaseCellValue = trimmed === "" ? null : draft;
    if (type === "number" && trimmed !== "") next = Number(draft);
    if (JSON.stringify(next) !== JSON.stringify(before.current)) {
      onSave(next);
      before.current = next;
    }
  }

  return (
    <input
      type={type}
      className="knowledge-db-cell"
      aria-label={property.name}
      disabled={disabled}
      value={draft}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.currentTarget.blur();
      }}
    />
  );
}

/** Chips in the cell; the popover searches, picks and creates options. Empty cells stay blank. */
function OptionCell({
  value,
  property,
  disabled,
  onSave,
  onCreateOption,
}: {
  value: DocDatabaseCellValue;
  property: DocDatabaseProperty;
  disabled: boolean;
  onSave: (value: DocDatabaseCellValue) => void;
  onCreateOption: (option: string) => Promise<void>;
}) {
  const multi = property.type === "multi_select";
  const selected = selectedOptions(value);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const needle = query.trim();
  const visible = property.options.filter((option) =>
    option.toLowerCase().includes(needle.toLowerCase()),
  );
  const canCreate =
    needle !== "" &&
    !property.options.some(
      (option) => option.toLowerCase() === needle.toLowerCase(),
    );

  function pick(option: string) {
    if (!multi) {
      onSave(selected.includes(option) ? null : option);
      setOpen(false);
      return;
    }
    onSave(
      selected.includes(option)
        ? selected.filter((item) => item !== option)
        : [...selected, option],
    );
  }

  async function create() {
    await onCreateOption(needle);
    pick(needle);
    setQuery("");
  }

  return (
    <Popover
      modal
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setQuery("");
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          disabled={disabled}
          aria-label={property.name}
          className="flex h-10 w-full items-center gap-1 overflow-hidden px-3 text-left"
        >
          {selected.map((option) => (
            <span
              key={option}
              className="knowledge-db-chip"
              style={optionStyle(option)}
            >
              {option}
            </span>
          ))}
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-56 bg-[#242424] p-1.5"
        sideOffset={4}
      >
        <input
          autoFocus
          aria-label={`Search ${property.name} options`}
          placeholder="Search or create…"
          className="knowledge-db-input mb-1 w-full"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter") return;
            event.preventDefault();
            if (visible[0]) pick(visible[0]);
            else if (canCreate) void create();
          }}
        />
        <ul
          role="listbox"
          aria-multiselectable={multi}
          className="max-h-56 overflow-auto"
        >
          {visible.map((option) => (
            <li key={option}>
              <button
                type="button"
                role="option"
                aria-selected={selected.includes(option)}
                className="flex w-full items-center justify-between rounded px-2 py-1.5 text-left text-xs hover:bg-surface"
                onClick={() => pick(option)}
              >
                <span className="knowledge-db-chip" style={optionStyle(option)}>
                  {option}
                </span>
                {selected.includes(option) ? <Check size={12} /> : null}
              </button>
            </li>
          ))}
        </ul>
        {canCreate ? (
          <button
            type="button"
            className={cn(
              "w-full rounded px-2 py-1.5 text-left text-xs hover:bg-surface",
              visible.length > 0 && "border-t border-border",
            )}
            onClick={() => void create()}
          >
            Create “{needle}”
          </button>
        ) : null}
      </PopoverContent>
    </Popover>
  );
}

/** A date reads as text in the cell; picking happens in a calendar popover. */
function DateCell({
  value,
  property,
  disabled,
  onSave,
}: {
  value: DocDatabaseCellValue;
  property: DocDatabaseProperty;
  disabled: boolean;
  onSave: (value: DocDatabaseCellValue) => void;
}) {
  const [open, setOpen] = useState(false);
  const iso = typeof value === "string" && value ? value.slice(0, 10) : null;
  const selected = iso ? new Date(`${iso}T00:00:00`) : undefined;

  return (
    <Popover modal open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          disabled={disabled}
          aria-label={property.name}
          className="flex h-10 w-full items-center px-3 text-left text-[13px] text-[#d4d4d4]"
        >
          {selected ? DATE_FORMAT.format(selected) : null}
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto bg-[#242424] p-0">
        <Calendar
          mode="single"
          selected={selected}
          onSelect={(date) => {
            onSave(date ? toIsoDate(date) : null);
            setOpen(false);
          }}
        />
        {iso ? (
          <button
            type="button"
            className="w-full border-t border-border px-3 py-2 text-left text-xs text-muted-foreground hover:text-foreground"
            onClick={() => {
              onSave(null);
              setOpen(false);
            }}
          >
            Clear
          </button>
        ) : null}
      </PopoverContent>
    </Popover>
  );
}

const DATE_FORMAT = new Intl.DateTimeFormat(undefined, {
  day: "numeric",
  month: "short",
  year: "numeric",
});

function toIsoDate(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

/** Same option, same colour: picked from the option's text so it needs no stored colour. */
export function optionStyle(option: string) {
  let hash = 0;
  for (const char of option) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  const [background, color] = OPTION_COLORS[hash % OPTION_COLORS.length]!;
  return { background, color };
}

const OPTION_COLORS: [string, string][] = [
  ["#1c3350", "#9cc7fb"],
  ["#1d3b2a", "#8fd6a8"],
  ["#43301b", "#f3b77a"],
  ["#34264d", "#c8a8f5"],
  ["#45233a", "#f2a5cf"],
  ["#163b3b", "#86d8d0"],
  ["#4a2222", "#f5a3a3"],
  ["#403a17", "#e8d77d"],
  ["#2a2a2a", "#d4d4d4"],
];

function selectedOptions(value: DocDatabaseCellValue) {
  if (Array.isArray(value)) return value;
  return typeof value === "string" && value ? [value] : [];
}

function toText(value: DocDatabaseCellValue) {
  if (value === null) return "";
  return Array.isArray(value) ? value.join(", ") : String(value);
}

function inputType(type: DocDatabaseProperty["type"]) {
  if (type === "number") return "number";
  return "text";
}
