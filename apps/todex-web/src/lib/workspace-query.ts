import { queryOptions } from "@tanstack/react-query";

import { todexClient } from "./todex-client";

export const workspaceQueryOptions = queryOptions({
  queryKey: ["workspace"],
  queryFn: () => todexClient.workspaces.list(),
  staleTime: Infinity,
});
