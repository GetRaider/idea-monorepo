"use client";

import { useMemo, useState, type KeyboardEvent } from "react";
import { Popover, PopoverTrigger } from "@repo/ui";

import { EmptyState } from "@components/empty-state";
import { PopoverContent } from "@components/ui";
import { SpaceTile } from "@/app/planning/space-tile";
import { StatusGlyph } from "@/app/planning/task-board.ui";
import { useTasks } from "@/app/planning/tasks-provider";
import { tasksUrlHelper } from "@/helpers/tasks-url.helper";

import {
  FileTextIcon,
  GoalIcon,
  PlusIcon,
  SearchIcon,
  TasksIcon,
} from "../icons";
import {
  filterNewTabSections,
  firstNewTabItem,
  type NewTabItem,
  type NewTabSection,
} from "./new-tab-menu";
import { readRecents, type RecentItem } from "./recents";
import { useShell } from "./shell-provider";
import { useVisiblePages } from "./shell-pages";

export function NewTabButton() {
  const [open, setOpen] = useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label="New tab"
          className="grid size-[30px] shrink-0 place-items-center rounded-[9px] border border-[#232327] text-[#a5a5ab] transition-colors hover:border-[#2f2f35] hover:bg-white/[0.03] hover:text-white data-[state=open]:border-[#2f2f35] data-[state=open]:text-white"
        >
          <PlusIcon size={14} />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        sideOffset={6}
        collisionPadding={12}
        className="w-[300px]"
        bodyClassName="p-1"
      >
        {open ? <NewTabMenu onDone={() => setOpen(false)} /> : null}
      </PopoverContent>
    </Popover>
  );
}

function NewTabMenu({ onDone }: { onDone: () => void }) {
  const [query, setQuery] = useState("");
  const sections = useNewTabSections();
  const visible = filterNewTabSections(sections, query);
  const {
    actions: { openInNewTab },
  } = useShell();

  const open = (item: NewTabItem) => {
    openInNewTab(
      { href: item.href, label: item.label, spaceColor: item.spaceColor },
      { activate: true },
    );
    onDone();
  };
  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== "Enter") return;
    const first = firstNewTabItem(visible);
    if (!first) return;
    event.preventDefault();
    open(first);
  };

  return (
    <div className="flex max-h-[min(508px,calc(100vh-102px))] flex-col">
      <label className="mx-0.5 mb-1 mt-0.5 flex h-9 shrink-0 items-center gap-2 rounded-[9px] border border-[#26262b] bg-[#0f0f11] px-2.5 text-[#6f6f76] focus-within:border-[#3c3c42]">
        <SearchIcon size={14} />
        <input
          autoFocus
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Open in a new tab…"
          aria-label="Search pages, Spaces and recent items"
          className="min-w-0 flex-1 bg-transparent text-[13px] text-foreground outline-none placeholder:text-[#6f6f76]"
        />
      </label>
      <div className="min-h-0 overflow-y-auto">
        {visible.length === 0 ? (
          <EmptyState
            size="sm"
            icon={SearchIcon}
            title="Nothing found"
            text="Try the name of a page, a Space or a task."
          />
        ) : (
          visible.map((section) => (
            <section key={section.title} aria-label={section.title}>
              <h3 className="px-2.5 pb-1 pt-2 text-[11px] font-medium text-[#6f6f76]">
                {section.title}
              </h3>
              {section.items.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => open(item)}
                  className="flex h-8 w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-[13px] text-[#cfcfd3] outline-none hover:bg-white/[0.05] focus-visible:bg-white/[0.07]"
                >
                  <span className="flex size-4 shrink-0 items-center justify-center text-[#8d8d93]">
                    {item.icon}
                  </span>
                  <span className="min-w-0 flex-1 truncate">{item.label}</span>
                  {item.hint ? (
                    <span className="shrink-0 font-mono text-[11px] text-[#6f6f76]">
                      {item.hint}
                    </span>
                  ) : null}
                </button>
              ))}
            </section>
          ))
        )}
      </div>
    </div>
  );
}

function useNewTabSections(): NewTabSection[] {
  const pages = useVisiblePages();
  const {
    state: { boards },
  } = useTasks();
  const [recents] = useState(readRecents);

  return useMemo(() => {
    const spaces = [...boards].sort(
      (left, right) => Number(right.isInbox) - Number(left.isInbox),
    );
    return [
      {
        title: "Recent",
        items: recents.map((recent) => ({
          key: `${recent.kind}:${recent.id}`,
          label: recent.label,
          href: recent.href,
          spaceColor: null,
          icon: <RecentGlyph recent={recent} />,
          hint: RECENT_HINT[recent.kind] ?? recent.task?.taskKey,
        })),
      },
      {
        title: "Pages",
        items: pages.map((page) => ({
          key: page.href,
          label: page.label,
          href: page.href,
          spaceColor: null,
          icon: <page.icon size={14} />,
        })),
      },
      {
        title: "Spaces",
        items: spaces.map((space) => ({
          key: space.id,
          label: space.name,
          href: tasksUrlHelper.routing.buildBoardUrl(space.id),
          spaceColor: space.color,
          icon: <SpaceTile space={space} size={16} />,
          hint: space.isInbox ? undefined : "Planning",
        })),
      },
    ];
  }, [boards, pages, recents]);
}

function RecentGlyph({ recent }: { recent: RecentItem }) {
  if (recent.task) return <StatusGlyph status={recent.task.status} />;
  if (recent.kind === "goal") return <GoalIcon size={14} />;
  if (recent.kind === "doc") return <FileTextIcon size={14} />;
  return <TasksIcon size={14} />;
}

const RECENT_HINT: Record<RecentItem["kind"], string | undefined> = {
  task: undefined,
  doc: "Doc",
  goal: "Goal",
};
