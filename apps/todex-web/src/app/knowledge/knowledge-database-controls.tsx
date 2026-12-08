"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import {
  AlignLeft,
  CalendarDays,
  CircleDot,
  Copy,
  FileText,
  Hash,
  List,
  MoreHorizontal,
  SquareCheck,
  Trash2,
  X,
  type LucideIcon,
} from "lucide-react";
import {
  Button,
  ConfirmDialog,
  Dialog,
  DialogActions,
  DialogCancelButton,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
  Input,
  Label,
  Popover,
  PopoverContent,
  PopoverTrigger,
  cn,
} from "@repo/ui";
import type {
  KnowledgeCellValue,
  KnowledgeDatabase,
  KnowledgeProperty,
  KnowledgePropertyType,
} from "@repo/api/todex";

import { todexClient } from "@lib/todex-client";

export const PROPERTY_TYPES: EditableType[] = [
  "text",
  "number",
  "select",
  "multi_select",
  "date",
  "checkbox",
];

const OPERATORS: Record<Operator, string> = {
  contains: "contains",
  equals: "is",
  not_equals: "is not",
  is_empty: "is empty",
  not_empty: "is not empty",
  greater_than: ">",
  less_than: "<",
};

const PROPERTY_ICONS: Record<KnowledgePropertyType, LucideIcon> = {
  title: FileText,
  text: AlignLeft,
  number: Hash,
  select: CircleDot,
  multi_select: List,
  date: CalendarDays,
  checkbox: SquareCheck,
};

export function PropertyIcon({ type }: { type: KnowledgePropertyType }) {
  const Icon = PROPERTY_ICONS[type];
  return <Icon size={14} className="shrink-0" aria-hidden />;
}

export function typeLabel(type: KnowledgePropertyType) {
  if (type === "multi_select") return "Multi-select";
  if (type === "title") return "Name";
  return type.charAt(0).toUpperCase() + type.slice(1);
}

/** The filter added when a property is picked: it applies at once and is refined in its pill. */
export function defaultFilter(property: KnowledgeProperty): Filter {
  if (property.type === "checkbox") {
    return { propertyId: property.id, operator: "equals", value: true };
  }
  if (property.type === "title" || property.type === "text") {
    return { propertyId: property.id, operator: "contains", value: "" };
  }
  return { propertyId: property.id, operator: "not_empty" };
}

export function SortButton({ ctx }: { ctx: DatabaseContext }) {
  const [open, setOpen] = useState(false);
  return (
    <PropertyPicker
      label="Sort"
      open={open}
      onOpenChange={setOpen}
      properties={ctx.database.properties}
      active={ctx.database.view.sorts.length > 0}
      onPick={(property) => {
        ctx.updateView({
          sorts: [{ propertyId: property.id, direction: "asc" }],
        });
        setOpen(false);
      }}
    />
  );
}

export function FilterButton({ ctx }: { ctx: DatabaseContext }) {
  const [open, setOpen] = useState(false);
  return (
    <PropertyPicker
      label="Filter"
      open={open}
      onOpenChange={setOpen}
      properties={ctx.database.properties}
      active={ctx.database.view.filters.length > 0}
      onPick={(property) => {
        ctx.updateView({
          filters: [...ctx.database.view.filters, defaultFilter(property)],
        });
        setOpen(false);
      }}
    />
  );
}

function PropertyPicker({
  label,
  open,
  onOpenChange,
  properties,
  active,
  onPick,
}: {
  label: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  properties: KnowledgeProperty[];
  active: boolean;
  onPick: (property: KnowledgeProperty) => void;
}) {
  return (
    <Popover modal open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn("knowledge-db-action", active && "text-foreground")}
        >
          {label}
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="w-48 bg-[#242424] p-1"
        sideOffset={4}
      >
        <p className="px-2 py-1 text-xs text-muted-foreground">{label} by</p>
        {properties.map((property) => (
          <button
            key={property.id}
            type="button"
            className="knowledge-db-menu-action"
            onClick={() => onPick(property)}
          >
            {property.name}
          </button>
        ))}
      </PopoverContent>
    </Popover>
  );
}

/** Active sort and filters as pills; each applies on change, Clear removes them all. */
export function ViewPills({ ctx }: { ctx: DatabaseContext }) {
  const { view, properties } = ctx.database;
  if (view.sorts.length === 0 && view.filters.length === 0) return null;
  const nameOf = (id: string) =>
    properties.find((property) => property.id === id)?.name ?? "Property";

  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2">
      {view.sorts.map((sort, index) => (
        <span
          key={`sort-${index}`}
          className="knowledge-db-pill flex items-center gap-1"
        >
          <button
            type="button"
            aria-label={`Sort ${nameOf(sort.propertyId)} ${sort.direction === "asc" ? "descending" : "ascending"}`}
            onClick={() =>
              ctx.updateView({
                sorts: view.sorts.map((item, i) =>
                  i === index
                    ? {
                        ...item,
                        direction: item.direction === "asc" ? "desc" : "asc",
                      }
                    : item,
                ),
              })
            }
          >
            {nameOf(sort.propertyId)} {sort.direction === "asc" ? "↑" : "↓"}
          </button>
          <PillRemove
            label={`Remove sort by ${nameOf(sort.propertyId)}`}
            onClick={() =>
              ctx.updateView({
                sorts: view.sorts.filter((_, i) => i !== index),
              })
            }
          />
        </span>
      ))}
      {view.filters.map((filter, index) => {
        const property = properties.find(
          (item) => item.id === filter.propertyId,
        );
        return (
          <FilterPill
            key={`filter-${index}`}
            filter={filter}
            property={property}
            onChange={(next) =>
              ctx.updateView({
                filters: view.filters.map((item, i) =>
                  i === index ? next : item,
                ),
              })
            }
            onRemove={() =>
              ctx.updateView({
                filters: view.filters.filter((_, i) => i !== index),
              })
            }
          />
        );
      })}
      <button
        type="button"
        className="ml-auto text-xs text-muted-foreground hover:text-foreground"
        onClick={() => ctx.updateView({ sorts: [], filters: [] })}
      >
        Clear
      </button>
    </div>
  );
}

function FilterPill({
  filter,
  property,
  onChange,
  onRemove,
}: {
  filter: Filter;
  property: KnowledgeProperty | undefined;
  onChange: (filter: Filter) => void;
  onRemove: () => void;
}) {
  const name = property?.name ?? "Property";
  const needsValue =
    filter.operator !== "is_empty" && filter.operator !== "not_empty";
  const summary =
    needsValue && filter.value !== undefined && filter.value !== ""
      ? `${name} ${OPERATORS[filter.operator]} ${formatValue(filter.value)}`
      : `${name} ${OPERATORS[filter.operator]}`;

  return (
    <span className="knowledge-db-pill flex items-center gap-1">
      <Popover modal>
        <PopoverTrigger asChild>
          <button type="button">{summary}</button>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          className="w-60 space-y-2 bg-[#242424] p-2"
          sideOffset={4}
        >
          <select
            aria-label="Condition"
            className="knowledge-db-input w-full"
            value={filter.operator}
            onChange={(event) => {
              const operator = event.target.value as Operator;
              onChange(
                operator === "is_empty" || operator === "not_empty"
                  ? { propertyId: filter.propertyId, operator }
                  : { ...filter, operator },
              );
            }}
          >
            {operatorsFor(property).map((operator) => (
              <option key={operator} value={operator}>
                {OPERATORS[operator]}
              </option>
            ))}
          </select>
          {needsValue && property ? (
            <FilterValue
              property={property}
              value={filter.value}
              onChange={(value) => onChange({ ...filter, value })}
            />
          ) : null}
        </PopoverContent>
      </Popover>
      <PillRemove label={`Remove filter on ${name}`} onClick={onRemove} />
    </span>
  );
}

function FilterValue({
  property,
  value,
  onChange,
}: {
  property: KnowledgeProperty;
  value: KnowledgeCellValue | undefined;
  onChange: (value: KnowledgeCellValue) => void;
}) {
  const [draft, setDraft] = useState(formatValue(value ?? null));
  if (property.type === "checkbox") {
    return (
      <select
        aria-label="Value"
        className="knowledge-db-input w-full"
        value={value === false ? "false" : "true"}
        onChange={(event) => onChange(event.target.value === "true")}
      >
        <option value="true">Checked</option>
        <option value="false">Unchecked</option>
      </select>
    );
  }
  if (property.type === "select" || property.type === "multi_select") {
    return (
      <select
        aria-label="Value"
        className="knowledge-db-input w-full"
        value={typeof value === "string" ? value : ""}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="" disabled>
          Pick an option
        </option>
        {property.options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    );
  }
  const commit = () => {
    if (property.type === "number") {
      const parsed = Number(draft);
      if (draft.trim() !== "" && Number.isFinite(parsed)) onChange(parsed);
      return;
    }
    onChange(draft);
  };
  return (
    <input
      aria-label="Value"
      autoFocus
      className="knowledge-db-input w-full"
      type={filterInputType(property.type)}
      value={draft}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === "Enter") commit();
      }}
    />
  );
}

function PillRemove({
  label,
  onClick,
}: {
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      className="text-muted-foreground hover:text-foreground"
      onClick={onClick}
    >
      <X size={12} />
    </button>
  );
}

export function DatabaseMenu({
  ctx,
  onDeleted,
}: {
  ctx: DatabaseContext;
  onDeleted: () => void;
}) {
  const [dialog, setDialog] = useState<null | "rename" | "delete">(null);
  const { database } = ctx;
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label="Database actions"
            className="knowledge-db-action"
          >
            <MoreHorizontal size={14} />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => setDialog("rename")}>
            Rename
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={
              database.view.sorts.length === 0 &&
              database.view.filters.length === 0
            }
            onSelect={() => ctx.updateView({ sorts: [], filters: [] })}
          >
            Clear view
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => setDialog("delete")}>
            Delete database
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {dialog === "rename" ? (
        <TextDialog
          title="Rename database"
          initial={database.name}
          confirmLabel="Rename"
          onClose={() => setDialog(null)}
          onSubmit={(name) =>
            ctx.run(() =>
              todexClient.knowledgeDatabases.rename(database.id, { name }),
            )
          }
        />
      ) : null}
      {dialog === "delete" ? (
        <ConfirmDialog
          title="Delete database"
          description={`Delete "${database.name}" and its ${plural(database.docs.length, "doc")}? This can't be undone.`}
          confirmLabel="Delete"
          onClose={() => setDialog(null)}
          onConfirm={async () => {
            await todexClient.knowledgeDatabases.remove(database.id);
            onDeleted();
          }}
        />
      ) : null}
    </>
  );
}

export function ColumnMenu({
  ctx,
  property,
}: {
  ctx: DatabaseContext;
  property: KnowledgeProperty;
}) {
  const [dialog, setDialog] = useState<null | "rename" | "options" | "delete">(
    null,
  );
  const { database } = ctx;
  const isTitle = property.type === "title";
  const hasOptions =
    property.type === "select" || property.type === "multi_select";
  const update = (body: {
    name?: string;
    type?: EditableType;
    options?: string[];
  }) =>
    ctx.run(() =>
      todexClient.knowledgeDatabases.updateProperty(
        database.id,
        property.id,
        body,
      ),
    );

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label={`${property.name} column actions`}
            className="shrink-0 rounded p-0.5 text-muted-foreground opacity-0 hover:text-foreground focus-visible:opacity-100 group-hover/th:opacity-100 data-[state=open]:opacity-100"
          >
            <MoreHorizontal size={14} />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          <DropdownMenuItem onSelect={() => setDialog("rename")}>
            Rename
          </DropdownMenuItem>
          {!isTitle ? (
            <DropdownMenuSub>
              <DropdownMenuSubTrigger>
                Type: {typeLabel(property.type)}
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent>
                {PROPERTY_TYPES.map((type) => (
                  <DropdownMenuItem
                    key={type}
                    disabled={type === property.type}
                    onSelect={() => update({ type })}
                  >
                    {typeLabel(type)}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuSubContent>
            </DropdownMenuSub>
          ) : null}
          {hasOptions ? (
            <DropdownMenuItem onSelect={() => setDialog("options")}>
              Edit options
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onSelect={() =>
              ctx.updateView({
                sorts: [{ propertyId: property.id, direction: "asc" }],
              })
            }
          >
            Sort ascending
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={() =>
              ctx.updateView({
                sorts: [{ propertyId: property.id, direction: "desc" }],
              })
            }
          >
            Sort descending
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={() =>
              ctx.updateView({
                filters: [...database.view.filters, defaultFilter(property)],
              })
            }
          >
            Filter by {property.name}
          </DropdownMenuItem>
          {!isTitle ? (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => setDialog("delete")}>
                Delete column
              </DropdownMenuItem>
            </>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>
      {dialog === "rename" ? (
        <TextDialog
          title="Rename column"
          initial={property.name}
          confirmLabel="Rename"
          onClose={() => setDialog(null)}
          onSubmit={(name) => update({ name })}
        />
      ) : null}
      {dialog === "options" ? (
        <OptionsDialog
          property={property}
          onClose={() => setDialog(null)}
          onSubmit={(options) => update({ options })}
        />
      ) : null}
      {dialog === "delete" ? (
        <ConfirmDialog
          title="Delete column"
          description={`Delete "${property.name}" and its values in every doc?`}
          confirmLabel="Delete"
          onClose={() => setDialog(null)}
          onConfirm={() =>
            ctx.run(() =>
              todexClient.knowledgeDatabases.deleteProperty(
                database.id,
                property.id,
              ),
            )
          }
        />
      ) : null}
    </>
  );
}

export function RowMenu({
  row,
  onOpen,
  onDuplicate,
  onDelete,
}: {
  row: KnowledgeDatabase["docs"][number];
  onOpen: () => void;
  onDuplicate: () => void;
  onDelete: () => Promise<void>;
}) {
  const [confirming, setConfirming] = useState(false);
  const title = row.title || "Untitled";
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label={`Actions for ${title}`}
            className="rounded p-1 text-muted-foreground opacity-0 hover:text-foreground focus-visible:opacity-100 group-hover/row:opacity-100 data-[state=open]:opacity-100"
          >
            <MoreHorizontal size={14} />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={onOpen}>
            <FileText className="size-4" aria-hidden />
            Open doc
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={onDuplicate}>
            <Copy className="size-4" aria-hidden />
            Duplicate
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            className="text-destructive"
            onSelect={() => setConfirming(true)}
          >
            <Trash2 className="size-4" aria-hidden />
            Delete doc
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {confirming ? (
        <ConfirmDialog
          title="Delete doc"
          description={`Delete "${title}"? This can't be undone.`}
          confirmLabel="Delete"
          onClose={() => setConfirming(false)}
          onConfirm={onDelete}
        />
      ) : null}
    </>
  );
}

export function AddPropertyDialog({
  onClose,
  onSubmit,
}: {
  onClose: () => void;
  onSubmit: (body: {
    name: string;
    type: EditableType;
    options: string[];
  }) => void;
}) {
  const [name, setName] = useState("");
  const [type, setType] = useState<EditableType>("text");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    onSubmit({ name: name.trim(), type, options: [] });
    onClose();
  };
  return (
    <Dialog title="New column" onClose={onClose}>
      <form className="space-y-4" onSubmit={submit}>
        <Field label="Name">
          <Input
            autoFocus
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </Field>
        <Field label="Type">
          <div className="grid grid-cols-3 gap-2">
            {PROPERTY_TYPES.map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={type === option}
                className={cn(
                  "h-9 rounded-md border text-sm",
                  type === option
                    ? "border-foreground bg-surface text-foreground"
                    : "border-border text-muted-foreground hover:text-foreground",
                )}
                onClick={() => setType(option)}
              >
                {typeLabel(option)}
              </button>
            ))}
          </div>
        </Field>
        <DialogActions>
          <DialogCancelButton />
          <Button type="submit" disabled={!name.trim()}>
            Add
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

function OptionsDialog({
  property,
  onClose,
  onSubmit,
}: {
  property: KnowledgeProperty;
  onClose: () => void;
  onSubmit: (options: string[]) => void;
}) {
  const [text, setText] = useState(property.options.join("\n"));
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const options = [
      ...new Set(
        text
          .split("\n")
          .map((line) => line.trim())
          .filter(Boolean),
      ),
    ];
    onSubmit(options);
    onClose();
  };
  return (
    <Dialog title={`${property.name} options`} onClose={onClose}>
      <form className="space-y-4" onSubmit={submit}>
        <Field label="One option per line">
          <textarea
            autoFocus
            rows={6}
            className="w-full rounded-md border border-border bg-transparent p-2 text-sm outline-none focus:border-foreground"
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
        </Field>
        <DialogActions>
          <DialogCancelButton />
          <Button type="submit">Save</Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

export function TextDialog({
  title,
  label = "Name",
  initial = "",
  confirmLabel,
  placeholder,
  onClose,
  onSubmit,
}: {
  title: string;
  label?: string;
  initial?: string;
  confirmLabel: string;
  placeholder?: string;
  onClose: () => void;
  onSubmit: (value: string) => void;
}) {
  const [value, setValue] = useState(initial);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!value.trim()) return;
    onSubmit(value.trim());
    onClose();
  };
  return (
    <Dialog title={title} onClose={onClose}>
      <form className="space-y-4" onSubmit={submit}>
        <Field label={label}>
          <Input
            autoFocus
            value={value}
            placeholder={placeholder}
            onChange={(event) => setValue(event.target.value)}
          />
        </Field>
        <DialogActions>
          <DialogCancelButton />
          <Button type="submit" disabled={!value.trim()}>
            {confirmLabel}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-2">
      <Label className="text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}

function operatorsFor(property: KnowledgeProperty | undefined): Operator[] {
  switch (property?.type) {
    case "checkbox":
      return ["equals"];
    case "number":
    case "date":
      return [
        "equals",
        "not_equals",
        "greater_than",
        "less_than",
        "is_empty",
        "not_empty",
      ];
    case "select":
    case "multi_select":
      return ["equals", "not_equals", "is_empty", "not_empty"];
    default:
      return ["contains", "equals", "not_equals", "is_empty", "not_empty"];
  }
}

function filterInputType(type: KnowledgePropertyType) {
  if (type === "number") return "number";
  if (type === "date") return "date";
  return "text";
}

function formatValue(value: KnowledgeCellValue) {
  if (value === null) return "";
  if (typeof value === "boolean") return value ? "checked" : "unchecked";
  return Array.isArray(value) ? value.join(", ") : String(value);
}

function plural(count: number, noun: string) {
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}

type EditableType = Exclude<KnowledgePropertyType, "title">;
type Filter = KnowledgeDatabase["view"]["filters"][number];
type Operator = Filter["operator"];

export interface DatabaseContext {
  database: KnowledgeDatabase;
  run: (perform: () => Promise<KnowledgeDatabase>) => void;
  updateView: (patch: {
    sorts?: KnowledgeDatabase["view"]["sorts"];
    filters?: KnowledgeDatabase["view"]["filters"];
  }) => void;
}
