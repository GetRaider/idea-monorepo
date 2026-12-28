import { tasksUrlHelper } from "@/helpers/tasks-url.helper";

import { useTasks } from "./tasks-provider";

/** Builds a board or task address from a Space id; Inbox has an address of its own. */
export function useBoardUrl() {
  const {
    state: { boards },
  } = useTasks();

  return (spaceId: string, taskKey?: string, parentTaskKey?: string) =>
    tasksUrlHelper.routing.buildBoardUrl(
      boards.find((board) => board.id === spaceId) ?? { id: spaceId },
      taskKey,
      parentTaskKey,
    );
}
