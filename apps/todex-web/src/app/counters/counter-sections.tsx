"use client";

import { useRef, useState, type ReactNode } from "react";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  pointerWithin,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { DropdownMenu, DropdownMenuTrigger, SpinnerRing } from "@repo/ui";
import { DEFAULT_USER_PREFERENCES } from "@repo/api/todex";
import type { Counter, CounterSection } from "@repo/api/todex";

import { Button, DropdownMenuContent, DropdownMenuItem } from "@components/ui";
import { EllipsisIcon, PlusIcon } from "@components/icons";

import { useUserPreferences } from "../settings/use-calendar-enabled";
import { CollapsibleCard, TaskTextButton } from "../planning/task-section.ui";
import {
  DraggableCounterRow,
  SectionDropArea,
  type CounterDrag,
  type CounterDrop,
} from "./counter-drag";
import {
  averageProgress,
  counterMove,
  groupBySection,
  NO_SECTION_ID,
  sectionMove,
  type CounterGroup,
} from "./counter-helpers";
import { CounterRow } from "./counter-row";
import { SectionNameDialog } from "./section-name-dialog";
import { useMoveCounter, useSectionActions } from "./use-counters";

/** Counter rows under the user's own collapsible sections. */
export function CounterSections({
  counters,
  sections,
  progressLabel,
  renderAction,
  arrangeable = !renderAction,
  onCreate,
}: CounterSectionsProps) {
  const move = useMoveCounter();
  const sectionActions = useSectionActions();
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
  const [drag, setDrag] = useState<{ id: string; data: CounterDrag }>();
  const [renaming, setRenaming] = useState<CounterGroup>();
  const renameAfterClose = useRef<CounterGroup | null>(null);
  const sensors = useSensors(
    // A short distance keeps a click on a name a click.
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
  );
  const groups = groupBySection(counters, sections);
  const isIdleVisible = (group: CounterGroup) =>
    group.counters.length > 0 || (arrangeable && group.sectionId !== null);
  const counterSkip =
    useUserPreferences().data?.counterSkip ??
    DEFAULT_USER_PREFERENCES.counterSkip;
  const visible = groups.filter(isIdleVisible);
  // Hidden sections join at the bottom, so starting a drag moves nothing.
  if (drag) visible.push(...groups.filter((group) => !isIdleVisible(group)));

  function toggle(groupId: string, open: boolean) {
    setCollapsed((current) => {
      const next = new Set(current);
      if (open) next.delete(groupId);
      else next.add(groupId);
      return next;
    });
  }

  function drop(event: DragEndEvent) {
    setDrag(undefined);
    const dragged = event.active.data.current as CounterDrag;
    const target = event.over?.data.current as CounterDrop | undefined;
    const group = groups.find((item) => item.id === target?.groupId);
    if (!target || !group) return;
    if (dragged.kind === "section") {
      const { sectionId } = dragged;
      if (group.id === sectionId) return;
      const targetId = group.id === NO_SECTION_ID ? null : group.id;
      const position = sectionMove(sections, sectionId, targetId);
      if (position !== null) {
        sectionActions.move.mutate({ sectionId, position });
      }
      return;
    }
    const counterId = String(event.active.id);
    const change = counterMove(group, counterId, target.beforeId);
    if (change) move.mutate({ counterId, ...change });
  }

  // The rename dialog opens once the menu is gone, or the menu takes focus back.
  function openRenameAfterClose(event: Event) {
    const group = renameAfterClose.current;
    if (!group) return;
    renameAfterClose.current = null;
    event.preventDefault();
    setRenaming(group);
  }

  function dragLabel() {
    if (!drag) return null;
    if (drag.data.kind === "section") {
      const { sectionId } = drag.data;
      return sections.find((section) => section.id === sectionId)?.name;
    }
    return counters.find((counter) => counter.id === drag.id)?.name;
  }

  function renderRow(counter: Counter, groupId: string) {
    if (!arrangeable) {
      return (
        <CounterRow
          key={counter.id}
          counter={counter}
          action={renderAction?.(counter)}
        />
      );
    }
    return (
      <DraggableCounterRow
        key={counter.id}
        groupId={groupId}
        counter={counter}
      />
    );
  }

  function sectionMenu(group: CounterGroup) {
    if (!arrangeable || group.sectionId === null) return null;
    const sectionId = group.sectionId;
    const deleting = sectionActions.remove.isPending;
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            size="icon"
            variant="ghost"
            className="ml-1 size-6 text-muted-foreground"
            aria-label={`Actions for ${group.name}`}
          >
            <EllipsisIcon size={14} />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="start"
          onCloseAutoFocus={openRenameAfterClose}
        >
          <DropdownMenuItem
            onSelect={() => {
              renameAfterClose.current = group;
            }}
          >
            Rename
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={deleting}
            onSelect={() => sectionActions.remove.mutate(sectionId)}
          >
            <span className="inline-grid [&>*]:col-start-1 [&>*]:row-start-1">
              <span className={deleting ? "invisible" : undefined}>Delete</span>
              {deleting ? (
                <SpinnerRing className="size-4 self-center justify-self-center border-2" />
              ) : null}
            </span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={pointerWithin}
      onDragStart={(event) =>
        setDrag({
          id: String(event.active.id),
          data: event.active.data.current as CounterDrag,
        })
      }
      onDragCancel={() => setDrag(undefined)}
      onDragEnd={drop}
    >
      <div className="-mb-4">
        {visible.map((group) => {
          const average = averageProgress(group.counters, counterSkip);
          const isOpen = !collapsed.has(group.id);
          return (
            <SectionDropArea
              key={group.id}
              groupId={group.id}
              isFixed={!arrangeable || group.sectionId === null}
            >
              {(titleProps) => (
                <CollapsibleCard
                  title={group.name}
                  count={group.counters.length}
                  badge={sectionMenu(group)}
                  aside={
                    progressLabel && average !== null
                      ? `${average}% ${progressLabel}`
                      : null
                  }
                  open={isOpen}
                  onToggle={() => toggle(group.id, !isOpen)}
                  titleProps={titleProps}
                >
                  <ul>
                    {group.counters.map((counter) =>
                      renderRow(counter, group.id),
                    )}
                  </ul>
                  {group.counters.length === 0 ? (
                    <div className="flex min-h-[46px] items-center px-4">
                      <TaskTextButton
                        onClick={() => onCreate?.(group.sectionId)}
                      >
                        <PlusIcon size={12} />
                        New counter
                      </TaskTextButton>
                    </div>
                  ) : null}
                </CollapsibleCard>
              )}
            </SectionDropArea>
          );
        })}
      </div>
      <DragOverlay dropAnimation={null}>
        {drag ? (
          <p className="w-fit max-w-xs cursor-grabbing truncate rounded-xl border border-border bg-popover px-4 py-3 text-sm font-medium shadow-md">
            {dragLabel()}
          </p>
        ) : null}
      </DragOverlay>
      {renaming?.sectionId ? (
        <SectionNameDialog
          initialName={renaming.name}
          isPending={sectionActions.rename.isPending}
          onClose={() => setRenaming(undefined)}
          onSubmit={(name) =>
            sectionActions.rename.mutate(
              { sectionId: renaming.id, name },
              { onSuccess: () => setRenaming(undefined) },
            )
          }
        />
      ) : null}
    </DndContext>
  );
}

export const CURRENT_WEEK_LABEL = "average progress this week";

interface CounterSectionsProps {
  counters: Counter[];
  sections: CounterSection[];
  /** Follows the percent in a section's header; left out, none is shown. */
  progressLabel?: string;
  /** Replaces the days. */
  renderAction?: (counter: Counter) => ReactNode;
  /** Rows and sections can be moved, sections edited, and empty ones show. */
  arrangeable?: boolean;
  /** Starts a new Counter in a section, offered where there are none. */
  onCreate?: (sectionId: string | null) => void;
}
