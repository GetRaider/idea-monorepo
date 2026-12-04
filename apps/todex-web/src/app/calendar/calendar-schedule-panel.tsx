"use client";

import { useEffect, useState } from "react";
import { Draggable } from "@fullcalendar/interaction";
import { Search } from "lucide-react";
import {
  Button,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui";
import type { CalendarEventTemplate } from "@repo/api/todex";

import { PlusIcon } from "@components/icons";

import { useCalendar } from "./calendar-provider";
import { PANEL_ASIDE, PanelHeader, SegmentedTabs } from "./calendar-panel-ui";
import {
  formatEstimate,
  TaskLine,
  useDebouncedValue,
} from "./calendar-task-scope";

export function CalendarSchedulePanel() {
  const {
    state: { templates, tasks, boards },
    actions: { createTemplate, updateTemplate, removeTemplate, setScheduleOpen },
  } = useCalendar();
  const [tab, setTab] = useState<ScheduleTab>("events");
  const [query, setQuery] = useState("");
  const [title, setTitle] = useState("");
  const [minutes, setMinutes] = useState("30");
  const [composing, setComposing] = useState(false);
  const [spaceId, setSpaceId] = useState("");
  const needle = useDebouncedValue(query, 200).trim().toLowerCase();
  const activeSpaceId =
    spaceId || boards.find((board) => board.name === "Inbox")?.id || boards[0]?.id || "";
  const matchedTemplates = needle
    ? templates.filter((template) => template.title.toLowerCase().includes(needle))
    : templates;
  const matchedTasks = tasks.filter((task) => {
    if (task.spaceId !== activeSpaceId) return false;
    if (
      task.scheduleSlots.some((slot) => slot.retiredAt == null) ||
      task.status === "done" ||
      task.status === "cancelled"
    ) {
      return false;
    }
    if (!needle) return true;
    return `${task.taskKey} ${task.summary}`.toLowerCase().includes(needle);
  });

  useEffect(() => {
    const root = document.querySelector("[data-calendar-schedule]");
    if (!(root instanceof HTMLElement)) return;
    const draggable = new Draggable(root, {
      itemSelector: "[data-template-id], [data-task-id]",
      eventData: (element) => {
        if (element.dataset.taskId) {
          return {
            title: element.dataset.title,
            duration: { minutes: Number(element.dataset.duration) || 30 },
            extendedProps: { taskId: element.dataset.taskId },
          };
        }
        return {
          title: element.dataset.title,
          duration: { minutes: Number(element.dataset.duration) || 30 },
          extendedProps: {
            templateId: element.dataset.templateId,
            description: element.dataset.description ?? "",
            spaceId: element.dataset.spaceId || null,
            taskScope: (element.dataset.taskScope ?? "")
              .split(",")
              .filter((id) => id.length > 0),
          },
        };
      },
    });
    return () => draggable.destroy();
  }, [tab, templates, tasks, needle]);

  return (
    <aside className={PANEL_ASIDE}>
      <PanelHeader
        title={
          <SegmentedTabs
            value={tab}
            options={[
              { value: "events", label: "Events" },
              { value: "tasks", label: "Tasks" },
            ]}
            onChange={setTab}
          />
        }
        closeLabel="Close backlog"
        onClose={() => setScheduleOpen(false)}
      />
      <div className="flex flex-col gap-2 px-3 pt-3">
        {tab === "tasks" ? (
          <SpaceSelect
            boards={boards}
            value={activeSpaceId}
            onChange={setSpaceId}
          />
        ) : null}
        <div className="flex items-center gap-1.5">
          <label className="flex h-8 min-w-0 flex-1 items-center gap-2 rounded-lg bg-accent/60 px-2.5">
            <Search size={14} className="shrink-0 text-muted-foreground" aria-hidden />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={tab === "events" ? "Search events" : "Search tasks"}
              aria-label={tab === "events" ? "Search events" : "Search tasks"}
              className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
          </label>
          {tab === "events" ? (
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="h-8 w-8 shrink-0 text-muted-foreground"
              aria-label="Add backlog template"
              onClick={() => setComposing(true)}
            >
              <PlusIcon size={14} />
            </Button>
          ) : null}
        </div>
      </div>
      <div
        data-calendar-schedule
        className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-3 py-3"
      >
        {tab === "events" && composing ? (
          <form
            className="mb-2 flex flex-col gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              const durationMinutes = Number(minutes);
              if (!title.trim() || !Number.isFinite(durationMinutes)) return;
              void createTemplate({
                title: title.trim(),
                durationMinutes,
              }).then(() => {
                setTitle("");
                setMinutes("30");
                setComposing(false);
              });
            }}
          >
            <input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Reusable event"
                className="min-w-0 flex-1 rounded-md border border-border bg-transparent px-2 py-1.5 text-sm"
              />
            <div className="flex gap-2">
              <input
                value={minutes}
                onChange={(event) => setMinutes(event.target.value)}
                aria-label="Duration minutes"
                className="w-16 rounded-md border border-border bg-transparent px-2 py-1.5 text-sm"
              />
              <Button type="submit" size="sm" variant="ghost">
                Add
              </Button>
            </div>
          </form>
        ) : null}
        {tab === "events"
          ? matchedTemplates.map((template) => (
              <BacklogRow
                key={template.id}
                template={template}
                color={
                  boards.find((board) => board.id === template.spaceId)?.color ??
                  "#7c7c86"
                }
                onSave={(body) => updateTemplate(template.id, body)}
                onDelete={() => removeTemplate(template.id)}
              />
            ))
          : matchedTasks.map((task) => (
              <div
                key={task.id}
                data-task-id={task.id}
                data-title={task.summary}
                data-duration={task.estimation ?? 30}
                className="flex cursor-grab items-center rounded-lg border border-transparent px-2 py-1.5 hover:border-border hover:bg-accent/50 active:cursor-grabbing"
              >
                <TaskLine task={task} showEstimate />
              </div>
            ))}
        {tab === "events" && matchedTemplates.length === 0 ? (
          <p className="px-1 text-xs text-muted-foreground">No events in the backlog.</p>
        ) : null}
        {tab === "tasks" && matchedTasks.length === 0 ? (
          <p className="px-1 text-xs text-muted-foreground">No unscheduled tasks.</p>
        ) : null}
      </div>
    </aside>
  );
}

function SpaceSelect({
  boards,
  value,
  onChange,
}: {
  boards: { id: string; name: string; color?: string | null }[];
  value: string;
  onChange: (spaceId: string) => void;
}) {
  return (
    <Select value={value || undefined} onValueChange={onChange}>
      <SelectTrigger aria-label="Space" className="h-8 rounded-lg text-sm">
        <SelectValue placeholder="Space" />
      </SelectTrigger>
      <SelectContent>
        {boards.map((board) => (
          <SelectItem key={board.id} value={board.id}>
            <span className="flex items-center gap-2">
              <span
                className="h-2.5 w-2.5 rounded-full bg-[var(--todex-swatch)]"
                style={{ ["--todex-swatch" as string]: board.color ?? "#7c7c86" }}
              />
              {board.name}
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function BacklogRow({
  template,
  color,
  onSave,
  onDelete,
}: {
  template: CalendarEventTemplate;
  color: string;
  onSave: (body: {
    title: string;
    durationMinutes: number;
  }) => Promise<unknown>;
  onDelete: () => Promise<unknown>;
}) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(template.title);
  const [minutes, setMinutes] = useState(String(template.durationMinutes));

  return (
    <div
      data-template-id={template.id}
      data-title={template.title}
      data-duration={template.durationMinutes}
      data-space-id={template.spaceId ?? ""}
      data-description={template.description}
      data-task-scope={template.taskScope.join(",")}
      className="rounded-lg border border-transparent px-2 py-1.5 text-sm hover:border-border hover:bg-accent/50"
    >
      {editing ? (
        <form
          className="flex flex-col gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            const durationMinutes = Number(minutes);
            if (!title.trim() || !Number.isFinite(durationMinutes)) return;
            void onSave({ title: title.trim(), durationMinutes }).then(() =>
              setEditing(false),
            );
          }}
        >
            <input
              value={title}
              aria-label="Template title"
              onChange={(event) => setTitle(event.target.value)}
              className="min-w-0 flex-1 rounded-md border border-border bg-transparent px-2 py-1 text-sm"
            />
          <div className="flex gap-2">
            <input
              value={minutes}
              aria-label="Duration minutes"
              onChange={(event) => setMinutes(event.target.value)}
              className="w-16 rounded-md border border-border bg-transparent px-2 py-1 text-sm"
            />
            <Button type="submit" size="sm" variant="ghost">
              Save
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setEditing(false)}
            >
              Cancel
            </Button>
          </div>
        </form>
      ) : (
        <div className="group flex cursor-grab items-center gap-2 active:cursor-grabbing">
          <span
            className="h-2.5 w-2.5 shrink-0 rounded-full bg-[var(--todex-swatch)]"
            style={{ ["--todex-swatch" as string]: color }}
          />
          <span className="min-w-0 flex-1 truncate">{template.title}</span>
          <span className="shrink-0 rounded bg-accent px-1.5 text-[11px] tabular-nums text-muted-foreground group-hover:hidden">
            {formatEstimate(template.durationMinutes)}
          </span>
          <button
            type="button"
            className="text-xs text-muted-foreground opacity-0 group-hover:opacity-100"
            onClick={() => setEditing(true)}
          >
            Edit
          </button>
          <button
            type="button"
            className="text-xs text-muted-foreground opacity-0 group-hover:opacity-100"
            onClick={() => void onDelete()}
          >
            Delete
          </button>
        </div>
      )}
    </div>
  );
}

type ScheduleTab = "events" | "tasks";
