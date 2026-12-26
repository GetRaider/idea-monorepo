"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Popover, PopoverTrigger, cn } from "@repo/ui";

import {
  menuItemClassName,
  menuLabelClassName,
  menuSeparatorClassName,
  PopoverContent,
} from "@components/ui";
import {
  ClockIcon,
  EllipsisIcon,
  SettingsIcon,
  LayersIcon,
} from "@components/icons";

import { todexClient } from "@lib/todex-client";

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
        <PopoverContent align="end" className="w-[362px]">
          <PlannableHoursForm onClose={() => setView("closed")} />
        </PopoverContent>
      ) : (
        <PopoverContent align="end" title="Calendar" className="w-[262px]">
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
      <button type="button" className={menuItemClassName} onClick={onHours}>
        <ClockIcon size={14} />
        Plannable hours
        <span className="ml-auto whitespace-nowrap text-[13px] tabular-nums text-[#8d8d93]">
          {hours}
        </span>
      </button>
      <Link href="/calendar/distribution" className={menuItemClassName}>
        <LayersIcon size={14} />
        Time distribution
      </Link>
      <Link href="/settings?section=calendar" className={menuItemClassName}>
        <SettingsIcon size={14} />
        Calendar settings
      </Link>
      <div className={menuSeparatorClassName} />
      <p className={menuLabelClassName}>Time format</p>
      <TimeFormatControl className="mx-0.5 mb-1 flex" />
      <div className={menuSeparatorClassName} />
      <GoogleStatus />
    </>
  );
}

function GoogleStatus() {
  const { data: google } = useQuery({
    queryKey: ["calendar-google"],
    queryFn: () => todexClient.calendar.google.status(),
  });
  return (
    <p className={menuLabelClassName}>
      Google Calendar · {google?.enabled ? "connected" : "not connected"}
    </p>
  );
}

type OptionsView = "closed" | "menu" | "hours";

interface OptionsListProps {
  onHours: () => void;
}
