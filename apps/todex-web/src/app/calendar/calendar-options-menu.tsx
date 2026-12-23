"use client";

import { useState } from "react";
import Link from "next/link";
import { Popover, PopoverContent, PopoverTrigger, cn } from "@repo/ui";

import {
  ClockIcon,
  EllipsisIcon,
  SettingsIcon,
  SlidersIcon,
} from "@components/icons";

import { TimeFormatControl } from "../settings/time-format-control";
import {
  PlannableHoursForm,
  usePlannableHoursLabel,
} from "./calendar-day-bounds";
import {
  toolbarButtonClassName,
  toolbarIconButtonClassName,
} from "./calendar-toolbar-button";

export function CalendarOptionsMenu() {
  const [view, setView] = useState<OptionsView>("closed");
  return (
    <Popover
      open={view !== "closed"}
      onOpenChange={(open) => setView(open ? "menu" : "closed")}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label="Calendar options"
          title="Calendar options"
          className={cn(toolbarButtonClassName, toolbarIconButtonClassName)}
        >
          <EllipsisIcon size={14} />
        </button>
      </PopoverTrigger>
      {view === "hours" ? (
        <PopoverContent
          align="end"
          className="w-[22rem] overflow-hidden rounded-2xl bg-popover p-0 shadow-2xl"
        >
          <PlannableHoursForm onClose={() => setView("closed")} />
        </PopoverContent>
      ) : (
        <PopoverContent align="end" className="w-64 p-1">
          <OptionsList onHours={() => setView("hours")} />
        </PopoverContent>
      )}
    </Popover>
  );
}

function OptionsList({ onHours }: OptionsListProps) {
  const hours = usePlannableHoursLabel();
  return (
    <>
      <button type="button" className={optionClassName} onClick={onHours}>
        <ClockIcon size={14} />
        Plannable hours
        <span className="ml-auto whitespace-nowrap text-xs tabular-nums text-muted-foreground">
          {hours}
        </span>
      </button>
      <Link href="/calendar/distribution" className={optionClassName}>
        <SlidersIcon size={14} />
        Time distribution
      </Link>
      <Link href="/settings?section=calendar" className={optionClassName}>
        <SettingsIcon size={14} />
        Calendar settings
      </Link>
      <div className="-mx-1 my-1 h-px bg-border" />
      <p className="px-2 pb-1.5 pt-1 text-xs text-muted-foreground">
        Time format
      </p>
      <TimeFormatControl className="mx-1 mb-1 flex" />
    </>
  );
}

const optionClassName =
  "flex h-8 w-full items-center gap-2 rounded-md px-2 text-left text-sm hover:bg-accent";

type OptionsView = "closed" | "menu" | "hours";

interface OptionsListProps {
  onHours: () => void;
}
