import type { QueryClient } from "@tanstack/react-query";

/**
 * Pulls Google's changes now, every interval while the page is visible, and when
 * the page comes back into view or focus. Pulls never overlap. Returns a stop function.
 */
export function startGooglePulling(options: GooglePullingOptions): () => void {
  const { pull, onChanged, intervalMs, page, isVisible } = options;
  const focusTarget = options.focusTarget ?? page;
  let running = false;
  let stopped = false;

  async function tick() {
    if (stopped || running || !isVisible()) return;
    running = true;
    try {
      const { changed } = await pull();
      if (!stopped && changed > 0) onChanged();
    } catch {
      // A failed pull is retried on the next tick.
    } finally {
      running = false;
    }
  }

  const run = () => void tick();
  const timerId = setInterval(run, intervalMs);
  page.addEventListener("visibilitychange", run);
  focusTarget.addEventListener("focus", run);
  run();

  return () => {
    stopped = true;
    clearInterval(timerId);
    page.removeEventListener("visibilitychange", run);
    focusTarget.removeEventListener("focus", run);
  };
}

/** A pull changes events, and tasks whose block was moved in Google. */
export async function refreshPulledCalendar(queryClient: QueryClient) {
  await Promise.all(
    ["calendar-events", "calendar-tasks", "tasks"].map((key) =>
      queryClient.invalidateQueries({ queryKey: [key] }),
    ),
  );
}

export interface GooglePullingOptions {
  pull: () => Promise<{ changed: number }>;
  onChanged: () => void;
  intervalMs: number;
  /** Fires "visibilitychange" (the document). */
  page: EventTarget;
  /** Fires "focus" (the window); defaults to `page`. */
  focusTarget?: EventTarget;
  isVisible: () => boolean;
}
