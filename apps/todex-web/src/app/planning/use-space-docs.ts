"use client";

import { useQuery } from "@tanstack/react-query";
import { DocType } from "@repo/api/todex";

import { todexClient } from "@lib/todex-client";

import { isTreeDoc } from "../knowledge/tree-doc";

/** A Space's Knowledge docs and goals; both are undefined until loaded. */
export function useSpaceDocs(spaceId: string) {
  const query = useQuery({
    queryKey: ["docs", { spaceId }],
    queryFn: () => todexClient.docs.list({ spaceId }),
  });
  return {
    docs: query.data?.filter(isTreeDoc),
    goals: query.data?.filter((doc) => doc.type === DocType.GOAL),
    isError: query.isError,
  };
}
