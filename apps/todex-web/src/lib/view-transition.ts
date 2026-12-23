/**
 * Applies `update` and fades from the old view to the new one; a named task
 * glides to its new place. Browsers without view transitions just update.
 */
export function withViewTransition(update: () => void, taskId?: string): void {
  if (
    typeof document === "undefined" ||
    !document.startViewTransition ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    update();
    return;
  }
  const source = nameTask(taskId);
  let target: HTMLElement | null = null;
  const transition = document.startViewTransition(async () => {
    update();
    await new Promise((resolve) => window.setTimeout(resolve, SETTLE_MS));
    if (source) source.style.viewTransitionName = "";
    if (source) target = nameTask(taskId);
  });
  // A newer transition replaces this one, which rejects `ready`.
  transition.ready.catch(() => undefined);
  void transition.finished
    .catch(() => undefined)
    .then(() => {
      if (source) source.style.viewTransitionName = "";
      if (target) target.style.viewTransitionName = "";
    });
}

function nameTask(taskId: string | undefined): HTMLElement | null {
  if (!taskId) return null;
  const element = document.querySelector<HTMLElement>(
    `[data-task-surface] [data-task-id="${CSS.escape(taskId)}"]`,
  );
  if (element) element.style.viewTransitionName = "moved-task";
  return element;
}

/** Long enough for React Query to tell React about the changed cache. */
const SETTLE_MS = 24;
