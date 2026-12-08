"use client";

import { useCallback, useEffect, useState } from "react";

const SPACE_STORAGE_KEY = "todex:knowledge-space:v1";
const EXPANDED_STORAGE_KEY = "todex:knowledge-expanded-folders:v1";

/** The Space last picked on Knowledge home; null until one was picked on this browser. */
export function useKnowledgeSpaceId() {
  const [spaceId, setSpaceIdState] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setSpaceIdState(readString(SPACE_STORAGE_KEY));
    setLoaded(true);
  }, []);

  const setSpaceId = useCallback((next: string) => {
    setSpaceIdState(next);
    writeString(SPACE_STORAGE_KEY, next);
  }, []);

  return { spaceId, setSpaceId, loaded };
}

export function useExpandedFolders() {
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());

  useEffect(() => {
    setExpanded(new Set(readIds(EXPANDED_STORAGE_KEY)));
  }, []);

  const toggle = useCallback((folderId: string) => {
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(folderId)) next.delete(folderId);
      else next.add(folderId);
      writeString(EXPANDED_STORAGE_KEY, JSON.stringify([...next]));
      return next;
    });
  }, []);

  return { expanded, toggle };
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
