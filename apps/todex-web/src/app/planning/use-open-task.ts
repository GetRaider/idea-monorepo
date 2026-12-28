import { useRouter } from "next/navigation";

import { useTasks } from "./tasks-provider";
import { useBoardUrl } from "./use-board-url";

/** Opens a task in place, or in its own Space when this view does not hold it. */
export function useOpenTask() {
  const router = useRouter();
  const boardUrl = useBoardUrl();
  const {
    state: { tasks },
    actions: { setSelectedTaskId },
  } = useTasks();

  return (task: { id: string; taskKey: string; spaceId: string | null }) => {
    if (tasks.some((item) => item.id === task.id)) setSelectedTaskId(task.id);
    else if (task.spaceId) router.push(boardUrl(task.spaceId, task.taskKey));
  };
}
