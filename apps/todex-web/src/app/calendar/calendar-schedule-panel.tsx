"use client";

import { useEffect, useState } from "react";
import { Draggable } from "@fullcalendar/interaction";
import { Search } from "lucide-react";
import { cn } from "@repo/ui";
import type { CalendarEventTemplate, Space, Task } from "@repo/api/todex";

import { EmptyState } from "@components/empty-state";
import { Button } from "@components/ui";
import {
  CalendarClockIcon,
  LayersIcon,
  PlusIcon,
  SearchIcon,
} from "@components/icons";
import { SpaceSwatch } from "@components/space-swatch";

import { PriorityGlyph } from "../planning/task-board.ui";
import { NEUTRAL_BLOCK_COLOR } from "./calendar-blocks";
import { dayAndMonth } from "./calendar-month";
import { useCalendar } from "./calendar-provider";
import { SideCard, SideCardHeader, SideCardHint } from "./calendar-side-card";
import { groupTasksBySpace } from "./calendar-task-helpers";
import { formatEstimate, useDebouncedValue } from "./calendar-task-scope";
import { useUnscheduledTasks } from "./use-unscheduled-tasks";

export function CalendarSchedulePanel() {
  const {
    state: { templates, boards, scheduleTab: tab },
    actions: {
      createTemplate,
      updateTemplate,
      removeTemplate,
      setScheduleOpen,
      setScheduleTab: setTab,
    },
  } = useCalendar();
  const [query, setQuery] = useState("");
  const [title, setTitle] = useState("");
  const [minutes, setMinutes] = useState("30");
  const [composing, setComposing] = useState(false);
  const needle = useDebouncedValue(query, 200).trim().toLowerCase();
  const unscheduled = useUnscheduledTasks();
  const matchedTemplates = needle
    ? templates.filter((template) =>
        template.title.toLowerCase().includes(needle),
      )
    : templates;
  const matchedTasks = needle
    ? unscheduled.filter((task) =>
        `${task.taskKey} ${task.summary}`.toLowerCase().includes(needle),
      )
    : unscheduled;
  const searchLabel = tab === "blocks" ? "Search blocks" : "Search tasks";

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
  }, []);

  return (
    <SideCard label="To schedule" className="min-h-0 flex-1 overflow-hidden">
      <SideCardHeader
        closeLabel="Close To schedule"
        onClose={() => setScheduleOpen(false)}
      >
        <h2 className="text-[13.5px] font-semibold">To schedule</h2>
      </SideCardHeader>
      <div
        role="tablist"
        aria-label="To schedule"
        className="mx-3.5 flex shrink-0 gap-[18px] border-b border-[#1f1f22]"
      >
        <ScheduleTabButton
          label="Tasks"
          count={unscheduled.length}
          selected={tab === "tasks"}
          onSelect={() => setTab("tasks")}
        />
        <ScheduleTabButton
          label="Blocks"
          count={templates.length}
          selected={tab === "blocks"}
          onSelect={() => setTab("blocks")}
        />
      </div>
      <div className="flex shrink-0 items-center gap-1.5 px-2 pt-2">
        <label className="flex h-8 min-w-0 flex-1 items-center gap-2 rounded-[9px] border border-[#222226] bg-[#0b0b0d] px-2.5 focus-within:border-[#3c3c42]">
          <Search size={14} className="shrink-0 text-[#76767d]" aria-hidden />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={searchLabel}
            aria-label={searchLabel}
            className="min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-[#76767d]"
          />
        </label>
        {tab === "blocks" ? (
          <Button
            type="button"
            size="icon"
            variant="ghost"
            className="h-8 w-8 shrink-0 text-muted-foreground"
            aria-label="Add reusable block"
            title="Add reusable block"
            onClick={() => setComposing(true)}
          >
            <PlusIcon size={14} />
          </Button>
        ) : null}
      </div>
      <div
        data-calendar-schedule
        className="min-h-0 flex-1 overflow-y-auto px-2 pb-2 pt-2"
      >
        {tab === "blocks" && composing ? (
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
              placeholder="Reusable block"
              aria-label="Block title"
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
        {tab === "blocks"
          ? matchedTemplates.map((template) => (
              <BlockRow
                key={template.id}
                template={template}
                space={boards.find((board) => board.id === template.spaceId)}
                onSave={(body) => updateTemplate(template.id, body)}
                onDelete={() => removeTemplate(template.id)}
              />
            ))
          : groupTasksBySpace(matchedTasks, boards).map((group) => (
              <section key={group.space.id} aria-label={group.space.name}>
                <h3 className="flex items-center gap-2 px-1 pb-1.5 pt-2 text-xs text-[#8d8d93]">
                  <SpaceSwatch color={group.space.color} />
                  <span className="min-w-0 flex-1 truncate">
                    {group.space.name}
                  </span>
                  {group.minutes > 0 ? (
                    <span className="shrink-0 tabular-nums">
                      {formatEstimate(group.minutes)}
                    </span>
                  ) : null}
                </h3>
                {group.tasks.map((task) => (
                  <TaskRow key={task.id} task={task} />
                ))}
              </section>
            ))}
        {tab === "blocks" && matchedTemplates.length === 0 ? (
          <EmptyState
            icon={needle ? SearchIcon : LayersIcon}
            title={needle ? "No matching blocks" : "No reusable blocks yet"}
            text={
              needle
                ? undefined
                : "Save a block you plan often, like Deep work, and drag it in."
            }
          />
        ) : null}
        {tab === "tasks" && matchedTasks.length === 0 ? (
          <EmptyState
            icon={needle ? SearchIcon : CalendarClockIcon}
            title={needle ? "No matching tasks" : "Everything has a time"}
            text={
              needle
                ? undefined
                : "Tasks without a time wait here to be planned."
            }
          />
        ) : null}
      </div>
      <SideCardHint>
        {tab === "tasks"
          ? "Tasks without a time. Drag one onto the calendar."
          : "Reusable blocks with no repeat. Drag one in whenever you need it."}
      </SideCardHint>
    </SideCard>
  );
}

function ScheduleTabButton({
  label,
  count,
  selected,
  onSelect,
}: ScheduleTabButtonProps) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={selected}
      className={cn(
        "-mb-px flex items-center gap-1.5 border-b py-[9px] text-[12.5px] font-medium outline-none focus-visible:ring-2 focus-visible:ring-white/30",
        selected
          ? "border-[#f2f2f3] text-foreground"
          : "border-transparent text-[#8d8d93] hover:text-foreground",
      )}
      onClick={onSelect}
    >
      {label}
      <span className="text-[11.5px] tabular-nums text-[#76767d]">{count}</span>
    </button>
  );
}

function TaskRow({ task }: { task: Task }) {
  return (
    <div
      data-task-id={task.id}
      data-title={task.summary}
      data-duration={task.estimation ?? 30}
      title={`${task.taskKey} ${task.summary}`}
      className={cn(rowClassName, "cursor-grab active:cursor-grabbing")}
    >
      <span className="line-clamp-2 text-[13px] font-medium">
        {task.summary}
      </span>
      <span className="flex items-center gap-2 text-[11.5px] tabular-nums text-[#8d8d93]">
        <PriorityGlyph priority={task.priority} />
        {task.estimation ? (
          <span>{formatEstimate(task.estimation)}</span>
        ) : null}
        {task.dueDate ? (
          <span>Due {dayAndMonth(new Date(task.dueDate), "short")}</span>
        ) : null}
      </span>
    </div>
  );
}

function BlockRow({
  template,
  space,
  onSave,
  onDelete,
}: {
  template: CalendarEventTemplate;
  space: Space | undefined;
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
      className={rowClassName}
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
        <div className="group flex cursor-grab flex-col gap-1.5 active:cursor-grabbing">
          <span className="flex items-center gap-2 text-[13px] font-medium">
            <SpaceSwatch color={space?.color ?? NEUTRAL_BLOCK_COLOR} />
            <span className="min-w-0 flex-1 truncate">{template.title}</span>
          </span>
          <span className="flex items-center gap-2 text-[11.5px] text-[#8d8d93]">
            <span className="min-w-0 flex-1 truncate tabular-nums">
              {formatEstimate(template.durationMinutes)} ·{" "}
              {space?.name ?? "No Space"}
            </span>
            <button
              type="button"
              className={rowActionClassName}
              onClick={() => setEditing(true)}
            >
              Edit
            </button>
            <button
              type="button"
              className={rowActionClassName}
              onClick={() => void onDelete()}
            >
              Delete
            </button>
          </span>
        </div>
      )}
    </div>
  );
}

const rowClassName =
  "mb-1.5 flex flex-col gap-1.5 rounded-[9px] border border-[#222226] bg-[#141416] px-2.5 py-[9px] hover:border-[#37373b]";

const rowActionClassName =
  "shrink-0 rounded opacity-0 outline-none hover:text-foreground focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-white/30 group-hover:opacity-100";

interface ScheduleTabButtonProps {
  label: string;
  count: number;
  selected: boolean;
  onSelect: () => void;
}
