"use client";

import { createContext, useContext, useRef, type RefObject } from "react";

import { besideCard } from "./calendar-card-fit";

/** The floating card (event popup) that popovers inside it should open beside. */
export const BesideCardContext =
  createContext<RefObject<HTMLElement | null> | null>(null);

/**
 * For a popover trigger: inside a floating card, `placement()` puts the content
 * beside the card; elsewhere it is null and the popover keeps its own placement.
 * Call `placement()` while the popover is open, so the trigger is measured.
 */
export function useBesideCard<T extends HTMLElement>() {
  const card = useContext(BesideCardContext);
  const triggerRef = useRef<T | null>(null);
  const placement = () => {
    const cardElement = card?.current;
    const trigger = triggerRef.current;
    if (!cardElement || !trigger) return null;
    return besideCard(
      cardElement.getBoundingClientRect(),
      trigger.getBoundingClientRect(),
      window.innerWidth,
    );
  };
  return { triggerRef, placement };
}
