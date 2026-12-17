"use client";

import {
  useEffect,
  useRef,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type Ref,
} from "react";
import { cn } from "@repo/ui";

import { CloseIcon } from "../icons";
import { NewTabButton } from "./new-tab-button";
import { useShell } from "./shell-provider";
import type { ShellTab } from "./shell-tabs";

export function TabStrip() {
  const {
    state: { tabs, activeTabId, freshTabId },
  } = useShell();
  const freshRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    freshRef.current?.scrollIntoView({ inline: "nearest", block: "nearest" });
  }, [freshTabId]);

  return (
    <div
      role="tablist"
      aria-label="Open views"
      className="flex min-w-0 flex-1 items-center gap-1.5 -my-1 overflow-x-auto px-0.5 py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {tabs.map((tab) => (
        <Tab
          key={tab.id}
          tab={tab}
          active={tab.id === activeTabId}
          fresh={tab.id === freshTabId}
          tabRef={tab.id === freshTabId ? freshRef : undefined}
        />
      ))}
      <NewTabButton />
    </div>
  );
}

function Tab({ tab, active, fresh, tabRef }: TabProps) {
  const {
    actions: { selectTab, closeTab },
  } = useShell();

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    selectTab(tab.id);
  };
  const handleAuxClick = (event: MouseEvent<HTMLDivElement>) => {
    if (event.button === 1) closeTab(tab.id);
  };
  const handleClose = (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    closeTab(tab.id);
  };

  return (
    <div
      ref={tabRef}
      role="tab"
      tabIndex={0}
      aria-selected={active}
      title={tab.label}
      onClick={() => selectTab(tab.id)}
      onKeyDown={handleKeyDown}
      onMouseDown={(event) => event.button === 1 && event.preventDefault()}
      onAuxClick={handleAuxClick}
      className={cn(
        "flex h-8 min-w-[132px] max-w-[220px] flex-[0_1_196px] cursor-pointer select-none items-center gap-2 rounded-[9px] border pl-2.5 pr-1.5 text-[12.5px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-white/30",
        active
          ? "border-[#3c3c43] bg-[linear-gradient(180deg,#26262b,#1e1e22)] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.07),0_4px_12px_-6px_rgba(0,0,0,0.8)]"
          : "border-[#232327] text-[#a5a5ab] hover:border-[#2f2f35] hover:bg-white/[0.03] hover:text-[#e6e6e9]",
        fresh &&
          "duration-500 animate-in fade-in-0 slide-in-from-top-1 motion-reduce:animate-none",
      )}
    >
      {tab.spaceColor ? (
        <span
          aria-hidden
          className={cn(
            "size-2 shrink-0 rounded-[3px] bg-[var(--space-color)]",
            !active && "opacity-85",
          )}
          style={{ "--space-color": tab.spaceColor } as CSSProperties}
        />
      ) : null}
      <span className="min-w-0 flex-1 truncate">{tab.label}</span>
      <button
        type="button"
        aria-label={`Close ${tab.label}`}
        onClick={handleClose}
        className="grid size-5 shrink-0 place-items-center rounded-md text-[#6f6f76] hover:bg-[#2a2a2f] hover:text-white"
      >
        <CloseIcon size={11} />
      </button>
    </div>
  );
}

interface TabProps {
  tab: ShellTab;
  active: boolean;
  fresh: boolean;
  tabRef?: Ref<HTMLDivElement>;
}
