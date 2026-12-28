"use client";

import { useCallback, useEffect, useState } from "react";

const VIEW_STORAGE_KEY = "todex:knowledge-view:v1";
const CLOSED_STORAGE_KEY = "todex:knowledge-closed:v1";

/** List or tree, remembered on this browser. */
export function useKnowledgeView() {
  const [view, setViewState] = useState<KnowledgeView>("list");

  useEffect(() => {
    if (readString(VIEW_STORAGE_KEY) === "tree") setViewState("tree");
  }, []);

  const setView = useCallback((next: KnowledgeView) => {
    setViewState(next);
    writeString(VIEW_STORAGE_KEY, next);
  }, []);

  return { view, setView };
}

/** Ids of the Spaces and folders closed in the tree; the rest is open. */
export function useClosedBranches() {
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set());

  useEffect(() => {
    setClosed(new Set(readIds(CLOSED_STORAGE_KEY)));
  }, []);

  const toggle = useCallback((id: string) => {
    setClosed((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      writeString(CLOSED_STORAGE_KEY, JSON.stringify([...next]));
      return next;
    });
  }, []);

  return { closed, toggle };
}

function readString(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function readIds(key: string): string[] {
  try {
    const parsed: unknown = JSON.parse(readString(key) ?? "[]");
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string")
      : [];
  } catch {
    return [];
  }
}

function writeString(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* private mode / quota */
  }
}

export type KnowledgeView = "list" | "tree";
